import type { Prisma } from "../../../generated/prisma/client.js";
import { logger } from "../../lib/logger.js";
import { notify, resolveNotifications } from "../../lib/notify.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { HOUR_MS, MINUTE_MS } from "../../utils/time.js";
import { OPEN_STAGES } from "../leads/leads.constants.js";
import { checkPermits } from "../listings/listings.permits.js";
import { activeSuperAdminIds } from "../users/users.repository.js";

/**
 * Overdue alerts and the daily platform summary (PDF Change 21).
 *
 * A background check runs every few minutes. It raises an alert for each
 * issue (grouped per issue, so a repeat bumps the same alert and escalates it)
 * and closes the alert once the issue is dealt with. Each alert is also
 * emailed once, when it is first raised (see notificationEmails.ts).
 *
 * Who hears about what:
 * - super admin: everything
 * - platform reviewer: only companies and listings assigned to them
 * - company owner and the assigned agent (until there is one, the manager who
 *   created the listing): their own enquiries and listings
 */

// ─── Thresholds (editable by the Super Admin) ────────────────

const SETTING_KEY = "alert_thresholds";

export const DEFAULT_THRESHOLDS = {
	/** Enquiry with nobody assigned for this long. */
	unassignedLeadMinutes: 15,
	/** Follow-up still open this long after its time. */
	followUpGraceMinutes: 0,
	/** Company or listing waiting for a review decision this long. */
	reviewOverdueHours: 48,
};
export type AlertThresholds = typeof DEFAULT_THRESHOLDS;

const LIMITS: Record<keyof AlertThresholds, [number, number]> = {
	unassignedLeadMinutes: [1, 1440],
	followUpGraceMinutes: [0, 1440],
	reviewOverdueHours: [1, 720],
};

export const getAlertThresholds = async (): Promise<AlertThresholds> => {
	const row = await prisma.platformSetting.findUnique({
		where: { key: SETTING_KEY },
	});
	const saved = (row?.value ?? {}) as Partial<AlertThresholds>;
	const out = { ...DEFAULT_THRESHOLDS };
	for (const k of Object.keys(DEFAULT_THRESHOLDS) as (keyof AlertThresholds)[]) {
		const v = Number(saved[k]);
		const [min, max] = LIMITS[k];
		if (Number.isFinite(v) && v >= min && v <= max) out[k] = Math.round(v);
	}
	return out;
};

export const updateAlertThresholds = async (values: AlertThresholds, reason: string, actorId: string) => {
	if (!reason?.trim()) throw new AppError("A reason is required to change alert thresholds.", 400);
	for (const k of Object.keys(DEFAULT_THRESHOLDS) as (keyof AlertThresholds)[]) {
		const v = values[k];
		const [min, max] = LIMITS[k];
		if (!Number.isInteger(v) || v < min || v > max)
			throw new AppError(`${k} must be a whole number from ${min} to ${max}.`, 400);
	}
	const previous = await getAlertThresholds();
	const next: AlertThresholds = {
		unassignedLeadMinutes: values.unassignedLeadMinutes,
		followUpGraceMinutes: values.followUpGraceMinutes,
		reviewOverdueHours: values.reviewOverdueHours,
	};
	await prisma.$transaction([
		prisma.platformSetting.upsert({
			where: { key: SETTING_KEY },
			create: { key: SETTING_KEY, value: next, updatedById: actorId },
			update: { value: next, updatedById: actorId },
		}),
		prisma.auditLog.create({
			data: {
				actorId,
				action: "config.alert_thresholds_changed",
				entityType: "configuration",
				entityId: SETTING_KEY,
				previousValue: previous,
				newValue: next,
				reason: reason.trim(),
			},
		}),
	]);
	return next;
};

// ─── Helpers ─────────────────────────────────────────────────

const BATCH = 500;
/** An open alert is raised again (and so escalates) at most this often. */
const REPEAT_LEADS_MIN = 60;
const REPEAT_REVIEWS_MIN = 24 * 60;

const ago = (from: Date, now: number) => {
	const m = Math.max(0, Math.round((now - from.getTime()) / MINUTE_MS));
	if (m < 60) return `${m} min`;
	const h = Math.round(m / 60);
	return h < 48 ? `${h} h` : `${Math.round(h / 24)} days`;
};

/** Active company owners per company. */
const ownersOf = async (companyIds: string[]) => {
	const rows = await prisma.user.findMany({
		where: {
			companyId: { in: [...new Set(companyIds)] },
			role: "company_owner",
			banned: { not: true },
		},
		select: { id: true, companyId: true },
	});
	const map = new Map<string, string[]>();
	for (const { id, companyId } of rows) {
		if (companyId) map.set(companyId, [...(map.get(companyId) ?? []), id]);
	}
	return map;
};

/** What `handlerOf` needs to know about a lead. */
const HANDLER_FIELDS = {
	assignedToId: true,
	listing: { select: { title: true, creator: { select: { id: true, role: true, banned: true } } } },
} satisfies Prisma.LeadSelect;

/** Who looks after a lead besides the owner: its assignee, or until there is one the manager who created the listing. */
const handlerOf = ({ assignedToId, listing: { creator } }: Prisma.LeadGetPayload<{ select: typeof HANDLER_FIELDS }>) =>
	assignedToId ?? (creator.role === "company_manager" && !creator.banned ? creator.id : null);

/** Closes open alerts of one kind whose issue no longer exists. */
const reconcile = async (prefix: string, suffix: string, stillActive: (ids: string[]) => Promise<Set<string>>) => {
	const open = await prisma.notification.findMany({
		where: {
			resolvedAt: null,
			dedupeKey: { startsWith: `${prefix}:`, endsWith: `:${suffix}` },
		},
		select: { dedupeKey: true },
		distinct: ["dedupeKey"],
		take: 5000,
	});
	const ids = open.map((n) => n.dedupeKey?.slice(prefix.length + 1, -(suffix.length + 1)) ?? "").filter(Boolean);
	if (!ids.length) return;
	const active = await stillActive(ids);
	const gone = ids.filter((id) => !active.has(id)).map((id) => `${prefix}:${id}:${suffix}`);
	if (gone.length) await resolveNotifications(gone);
};

const idSet = (rows: { id: string }[]) => new Set(rows.map((r) => r.id));

// ─── The checks ──────────────────────────────────────────────

const checkUnassignedLeads = async (t: AlertThresholds, admins: string[], now: number) => {
	const where: Prisma.LeadWhereInput = {
		assignedToId: null,
		isDuplicate: false,
		stage: { in: [...OPEN_STAGES] },
		createdAt: { lte: new Date(now - t.unassignedLeadMinutes * MINUTE_MS) },
	};
	const leads = await prisma.lead.findMany({
		where,
		select: {
			id: true,
			companyId: true,
			customerName: true,
			createdAt: true,
			...HANDLER_FIELDS,
		},
		orderBy: { createdAt: "asc" },
		take: BATCH,
	});
	const owners = await ownersOf(leads.map((l) => l.companyId));
	for (const l of leads) {
		const base = {
			type: "lead_unassigned_overdue",
			title: "Enquiry not assigned",
			body: `${l.customerName} enquired about "${l.listing.title}" ${ago(l.createdAt, now)} ago and nobody is assigned to it.`,
			priority: "HIGH" as const,
			dedupeKey: `lead:${l.id}:unassigned`,
			repeatAfterMinutes: REPEAT_LEADS_MIN,
		};
		await notify({
			...base,
			userIds: [...(owners.get(l.companyId) ?? []), handlerOf(l)],
			actionUrl: `/dashboard/leads?lead=${l.id}`,
		});
		await notify({
			...base,
			userIds: admins,
			actionUrl: `/admin/leads?lead=${l.id}`,
		});
	}
	await reconcile("lead", "unassigned", async (ids) =>
		idSet(
			await prisma.lead.findMany({
				where: {
					id: { in: ids },
					assignedToId: null,
					stage: { in: [...OPEN_STAGES] },
				},
				select: { id: true },
			}),
		),
	);
};

const checkFirstResponse = async (admins: string[], now: number) => {
	// Each company sets its own response window (minutes); the shortest allowed is 5.
	const candidates = await prisma.lead.findMany({
		where: {
			firstRespondedAt: null,
			isDuplicate: false,
			stage: { in: [...OPEN_STAGES] },
			createdAt: { lte: new Date(now - 5 * MINUTE_MS) },
		},
		select: {
			id: true,
			companyId: true,
			customerName: true,
			createdAt: true,
			...HANDLER_FIELDS,
			company: { select: { leadSlaMinutes: true } },
		},
		orderBy: { createdAt: "asc" },
		take: BATCH,
	});
	const late = candidates.filter((l) => l.createdAt.getTime() + l.company.leadSlaMinutes * MINUTE_MS <= now);
	const owners = await ownersOf(late.map((l) => l.companyId));
	for (const l of late) {
		const base = {
			type: "lead_response_overdue",
			title: "Enquiry not answered in time",
			body: `${l.customerName} has waited ${ago(l.createdAt, now)} for a first response about "${l.listing.title}".`,
			priority: "HIGH" as const,
			dedupeKey: `lead:${l.id}:response`,
			repeatAfterMinutes: REPEAT_LEADS_MIN,
		};
		await notify({
			...base,
			userIds: [...(owners.get(l.companyId) ?? []), handlerOf(l)],
			actionUrl: `/dashboard/leads?lead=${l.id}`,
		});
		await notify({
			...base,
			userIds: admins,
			actionUrl: `/admin/leads?lead=${l.id}`,
		});
	}
	await reconcile("lead", "response", async (ids) =>
		idSet(
			await prisma.lead.findMany({
				where: {
					id: { in: ids },
					firstRespondedAt: null,
					stage: { in: [...OPEN_STAGES] },
				},
				select: { id: true },
			}),
		),
	);
	// The "new enquiry" alert is closed by the first response too.
	await reconcile("lead", "new", async (ids) =>
		idSet(
			await prisma.lead.findMany({
				where: { id: { in: ids }, firstRespondedAt: null, stage: "NEW" },
				select: { id: true },
			}),
		),
	);
};

const checkFollowUps = async (t: AlertThresholds, admins: string[], now: number) => {
	const due = await prisma.followUp.findMany({
		where: {
			completedAt: null,
			cancelled: false,
			scheduledAt: { lte: new Date(now - t.followUpGraceMinutes * MINUTE_MS) },
			lead: { stage: { in: [...OPEN_STAGES] } },
		},
		select: {
			scheduledAt: true,
			lead: {
				select: {
					id: true,
					companyId: true,
					customerName: true,
					...HANDLER_FIELDS,
				},
			},
		},
		orderBy: { scheduledAt: "asc" },
		take: BATCH,
	});
	// One alert per enquiry (its oldest missed follow-up).
	const perLead = new Map<string, (typeof due)[number]>();
	for (const f of due) if (!perLead.has(f.lead.id)) perLead.set(f.lead.id, f);
	const owners = await ownersOf([...perLead.values()].map((f) => f.lead.companyId));
	for (const f of perLead.values()) {
		const base = {
			type: "followup_overdue",
			title: "Follow-up overdue",
			body: `The follow-up with ${f.lead.customerName} was due ${ago(f.scheduledAt, now)} ago.`,
			priority: "MEDIUM" as const,
			dedupeKey: `lead:${f.lead.id}:followup`,
			repeatAfterMinutes: REPEAT_LEADS_MIN,
		};
		await notify({
			...base,
			userIds: [...(owners.get(f.lead.companyId) ?? []), handlerOf(f.lead)],
			actionUrl: `/dashboard/leads?lead=${f.lead.id}`,
		});
		await notify({
			...base,
			userIds: admins,
			actionUrl: `/admin/leads?lead=${f.lead.id}`,
		});
	}
	await reconcile("lead", "followup", async (ids) => {
		const rows = await prisma.followUp.findMany({
			where: {
				leadId: { in: ids },
				completedAt: null,
				cancelled: false,
				scheduledAt: {
					lte: new Date(now - t.followUpGraceMinutes * MINUTE_MS),
				},
				lead: { stage: { in: [...OPEN_STAGES] } },
			},
			select: { leadId: true },
		});
		return new Set(rows.map((r) => r.leadId));
	});
};

/** Listings and companies waiting for a decision for too long (and "to review" alerts once decided). */
const checkReviews = async (t: AlertThresholds, admins: string[], now: number) => {
	const cutoff = new Date(now - t.reviewOverdueHours * HOUR_MS);
	const queued: Prisma.ListingWhereInput = {
		publicationStatus: { not: "DELETED" },
		deletedAt: null,
		OR: [{ approvalStatus: { in: ["SUBMITTED", "PENDING_REVIEW"] } }, { pendingChangesAt: { not: null } }],
	};
	const listings = await prisma.listing.findMany({
		where: {
			...queued,
			AND: [
				{
					OR: [
						{
							approvalStatus: { in: ["SUBMITTED", "PENDING_REVIEW"] },
							submittedAt: { lte: cutoff },
						},
						{
							approvalStatus: { notIn: ["SUBMITTED", "PENDING_REVIEW"] },
							pendingChangesAt: { lte: cutoff },
						},
					],
				},
			],
		},
		select: {
			id: true,
			title: true,
			submittedAt: true,
			pendingChangesAt: true,
			approvalStatus: true,
			assignedReviewerId: true,
			company: { select: { name: true } },
		},
		take: BATCH,
	});
	for (const l of listings) {
		const since =
			(l.approvalStatus === "SUBMITTED" || l.approvalStatus === "PENDING_REVIEW"
				? l.submittedAt
				: l.pendingChangesAt) ?? cutoff;
		await notify({
			userIds: [...admins, l.assignedReviewerId],
			type: "listing_review_overdue",
			title: "Listing review overdue",
			body: `"${l.title}" from ${l.company.name} has waited ${ago(since, now)} for a decision.`,
			actionUrl: `/admin/listing-approvals?listing=${l.id}`,
			priority: "HIGH",
			dedupeKey: `listing:${l.id}:review_overdue`,
			repeatAfterMinutes: REPEAT_REVIEWS_MIN,
		});
	}
	const stillQueued = async (ids: string[]) =>
		idSet(
			await prisma.listing.findMany({
				where: { id: { in: ids }, ...queued },
				select: { id: true },
			}),
		);
	await reconcile("listing", "review_overdue", stillQueued);
	await reconcile("listing", "review", stillQueued);

	const companies = await prisma.company.findMany({
		where: {
			status: { in: ["SUBMITTED", "PENDING_REVIEW"] },
			OR: [{ onboardingCompletedAt: { lte: cutoff } }, { onboardingCompletedAt: null, createdAt: { lte: cutoff } }],
		},
		select: {
			id: true,
			name: true,
			onboardingCompletedAt: true,
			createdAt: true,
			assignedReviewerId: true,
		},
		take: BATCH,
	});
	for (const c of companies) {
		await notify({
			userIds: [...admins, c.assignedReviewerId],
			type: "company_review_overdue",
			title: "Company review overdue",
			body: `${c.name} has waited ${ago(c.onboardingCompletedAt ?? c.createdAt, now)} for a registration decision.`,
			actionUrl: `/admin/companies?company=${c.id}`,
			priority: "HIGH",
			dedupeKey: `company:${c.id}:review_overdue`,
			repeatAfterMinutes: REPEAT_REVIEWS_MIN,
		});
	}
	const companyQueued = async (ids: string[]) =>
		idSet(
			await prisma.company.findMany({
				where: {
					id: { in: ids },
					status: { in: ["SUBMITTED", "PENDING_REVIEW"] },
				},
				select: { id: true },
			}),
		);
	await reconcile("company", "review_overdue", companyQueued);
	await reconcile("company", "review", companyQueued);
};

/** Live listings whose availability has not been reconfirmed on time. */
const checkAvailability = async (admins: string[], now: number) => {
	const where: Prisma.ListingWhereInput = {
		publicationStatus: "LIVE",
		deletedAt: null,
		availability: { nextConfirmDue: { lt: new Date(now) } },
	};
	const listings = await prisma.listing.findMany({
		where,
		select: {
			id: true,
			title: true,
			companyId: true,
			creatorId: true,
			assignedReviewerId: true,
			availability: { select: { nextConfirmDue: true } },
		},
		take: BATCH,
	});
	const owners = await ownersOf(listings.map((l) => l.companyId));
	for (const l of listings) {
		const base = {
			type: "availability_overdue",
			title: "Availability not reconfirmed",
			body: `"${l.title}" is live but its availability was due to be reconfirmed ${ago(l.availability?.nextConfirmDue ?? new Date(now), now)} ago.`,
			priority: "MEDIUM" as const,
			dedupeKey: `listing:${l.id}:availability`,
			repeatAfterMinutes: REPEAT_REVIEWS_MIN,
		};
		await notify({
			...base,
			userIds: [...(owners.get(l.companyId) ?? []), l.creatorId],
			actionUrl: `/listings/${l.id}`,
		});
		await notify({
			...base,
			userIds: [...admins, l.assignedReviewerId],
			actionUrl: `/admin/listings?listing=${l.id}`,
		});
	}
	await reconcile("listing", "availability", async (ids) =>
		idSet(
			await prisma.listing.findMany({
				where: { id: { in: ids }, ...where },
				select: { id: true },
			}),
		),
	);
};

// ─── Daily platform summary ──────────────────────────────────

/** Sent once a day from 08:00 UAE time to the Super Admin and each reviewer (their items only). */
const SUMMARY_HOUR_GST = 8;
const gstDate = (now: number) => new Date(now + 4 * HOUR_MS).toISOString().slice(0, 10);

const sendDailySummaries = async (now: number) => {
	if (new Date(now + 4 * HOUR_MS).getUTCHours() < SUMMARY_HOUR_GST) return;
	const key = `summary:${gstDate(now)}`;
	const staff = await prisma.user.findMany({
		where: {
			role: { in: ["super_admin", "platform_reviewer"] },
			banned: { not: true },
		},
		select: { id: true, role: true },
	});
	const sent = idSet(
		(
			await prisma.notification.findMany({
				where: { dedupeKey: key },
				select: { userId: true },
			})
		).map((n) => ({ id: n.userId })),
	);
	const todo = staff.filter((s) => !sent.has(s.id));
	if (!todo.length) return;

	const counts = async (reviewerId?: string) => {
		const mine = reviewerId ? { assignedReviewerId: reviewerId } : {};
		const [companies, listings, unanswered, followUps, deals, stale] = await Promise.all([
			prisma.company.count({
				where: { ...mine, status: { in: ["SUBMITTED", "PENDING_REVIEW"] } },
			}),
			prisma.listing.count({
				where: {
					...mine,
					publicationStatus: { not: "DELETED" },
					deletedAt: null,
					OR: [{ approvalStatus: { in: ["SUBMITTED", "PENDING_REVIEW"] } }, { pendingChangesAt: { not: null } }],
				},
			}),
			reviewerId
				? null
				: prisma.lead.count({
						where: {
							firstRespondedAt: null,
							isDuplicate: false,
							stage: { in: [...OPEN_STAGES] },
						},
					}),
			reviewerId
				? null
				: prisma.followUp.count({
						where: {
							completedAt: null,
							cancelled: false,
							scheduledAt: { lt: new Date(now) },
							lead: { stage: { in: [...OPEN_STAGES] } },
						},
					}),
			prisma.dealClaim.count({
				where: {
					status: "SUBMITTED",
					...(reviewerId ? { company: { assignedReviewerId: reviewerId } } : {}),
				},
			}),
			prisma.listing.count({
				where: {
					...mine,
					publicationStatus: "LIVE",
					deletedAt: null,
					OR: [
						{ availability: { nextConfirmDue: { lt: new Date(now) } } },
						{ availability: { isAvailable: false } },
						{ expiresAt: { lt: new Date(now) } },
					],
				},
			}),
		]);
		return [
			`Pending approvals: ${companies} companies, ${listings} listings`,
			unanswered !== null ? `Unanswered enquiries: ${unanswered}` : null,
			followUps !== null ? `Overdue follow-ups: ${followUps}` : null,
			`Deal claims to verify: ${deals}`,
			`Live listings needing attention (availability or expiry): ${stale}`,
		]
			.filter(Boolean)
			.join(" · ");
	};

	const platform = todo.some((s) => s.role === "super_admin") ? await counts() : "";
	for (const s of todo) {
		await notify({
			userIds: [s.id],
			type: "daily_summary",
			title: "Daily platform summary",
			body: s.role === "super_admin" ? platform : await counts(s.id),
			actionUrl: "/admin",
			priority: "LOW",
			dedupeKey: key,
		});
	}
	// Yesterday's summary is no longer current.
	await prisma.notification.updateMany({
		where: { type: "daily_summary", resolvedAt: null, dedupeKey: { not: key } },
		data: { resolvedAt: new Date(now) },
	});
};

// ─── The job ─────────────────────────────────────────────────

export const runAlertChecks = async () => {
	const now = Date.now();
	const [t, admins] = await Promise.all([getAlertThresholds(), activeSuperAdminIds()]);
	const steps: [string, () => Promise<void>][] = [
		["unassigned leads", () => checkUnassignedLeads(t, admins, now)],
		["first response", () => checkFirstResponse(admins, now)],
		["follow-ups", () => checkFollowUps(t, admins, now)],
		["reviews", () => checkReviews(t, admins, now)],
		["availability", () => checkAvailability(admins, now)],
		["permits", () => checkPermits(admins, now)],
		["daily summary", () => sendDailySummaries(now)],
	];
	// One failing check does not stop the others.
	for (const [name, step] of steps) {
		try {
			await step();
		} catch (error) {
			logger.error({ err: error }, `Alert check failed (${name})`);
		}
	}
};

const INTERVAL_MS = 5 * MINUTE_MS;

export const startAlertJob = () => {
	if (process.env.ALERT_JOB === "off") return;
	let running = false;
	const run = async () => {
		if (running) return; // a slow run is never overlapped
		running = true;
		try {
			await runAlertChecks();
		} finally {
			running = false;
		}
	};
	setTimeout(run, MINUTE_MS).unref();
	setInterval(run, INTERVAL_MS).unref();
};
