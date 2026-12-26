import type { LeadStage } from "../../../generated/prisma/client.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { notify, resolveNotifications } from "../../lib/notify.js";
import { isPlatformStaff, userHasCapability } from "../../middleware/permissions.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { type Page, pageInfo, skipOf } from "../../utils/pagination.js";
import type { Requester } from "../../utils/request.js";
import { activeCompanyOwnerIds } from "../users/users.repository.js";
import { CLOSED_STAGES } from "./leads.constants.js";

const leadIncludes = {
	listing: {
		select: { id: true, title: true, publicRef: true, category: true },
	},
	assignedTo: { select: { id: true, name: true, email: true } },
} satisfies Prisma.LeadInclude;

// ─── CREATE (public capture — no account required) ────────────

export interface CreateLeadInput {
	listingId: string;
	customerName: string;
	customerPhone?: string;
	customerEmail?: string;
	customerCountry?: string;
	preferredContact?: string;
	consentRecorded?: boolean;
	message?: string;
	sourcePage?: string;
	sourceForm?: string;
	utmSource?: string;
	utmMedium?: string;
	utmCampaign?: string;
	utmContent?: string;
	budget?: number;
	timeframe?: string;
	intent?: string;
}

export const createLead = async (data: CreateLeadInput) => {
	const listing = await prisma.listing.findUnique({
		where: { id: data.listingId },
		select: {
			id: true,
			companyId: true,
			creator: { select: { id: true, role: true, banned: true } },
			title: true,
			publicationStatus: true,
		},
	});
	if (!listing) throw new AppError("Listing not found", 404);
	if (listing.publicationStatus === "DELETED") throw new AppError("This listing is no longer available.", 410);

	// Lightweight duplicate detection — same listing, same contact info,
	// not already flagged as a duplicate itself. Flagged, not blocked: the
	// plan calls for surfacing duplicates to the team, not silently dropping
	// a genuine repeat enquiry.
	const contactFilters = [
		data.customerEmail ? { customerEmail: data.customerEmail } : null,
		data.customerPhone ? { customerPhone: data.customerPhone } : null,
	].filter((f): f is NonNullable<typeof f> => f !== null);

	const existing = contactFilters.length
		? await prisma.lead.findFirst({
				where: {
					listingId: listing.id,
					isDuplicate: false,
					OR: contactFilters,
				},
				orderBy: { createdAt: "desc" },
			})
		: null;

	// An agent handles the enquiries on their own listings. On a listing created by
	// an owner or a manager nobody is assigned yet: they choose who handles it.
	const creator = listing.creator.banned ? null : listing.creator;
	const lead = await prisma.lead.create({
		data: {
			listingId: listing.id,
			companyId: listing.companyId,
			assignedToId: creator?.role === "agent" ? creator.id : null,
			customerName: data.customerName,
			customerPhone: data.customerPhone,
			customerEmail: data.customerEmail,
			customerCountry: data.customerCountry,
			preferredContact: data.preferredContact,
			consentRecorded: data.consentRecorded ?? false,
			message: data.message,
			sourcePage: data.sourcePage,
			sourceForm: data.sourceForm,
			utmSource: data.utmSource,
			utmMedium: data.utmMedium,
			utmCampaign: data.utmCampaign,
			utmContent: data.utmContent,
			budget: data.budget != null ? new Prisma.Decimal(data.budget) : undefined,
			timeframe: data.timeframe,
			intent: data.intent,
			isDuplicate: !!existing,
			duplicateOfId: existing?.id,
		},
		include: leadIncludes,
	});

	// Counted in listing performance (enquiry conversion), duplicates excluded.
	if (!existing) {
		await prisma.performanceEvent.create({
			data: {
				listingId: listing.id,
				companyId: listing.companyId,
				eventType: "ENQUIRY_SUBMITTED",
				sourcePage: data.sourcePage,
				utmSource: data.utmSource,
				utmMedium: data.utmMedium,
				utmCampaign: data.utmCampaign,
			},
		});
	}

	// The company owner and whoever created the listing hear about every new enquiry.
	const owners = await activeCompanyOwnerIds(listing.companyId);
	await notify({
		userIds: [creator?.id, ...owners],
		type: "lead_received",
		title: "New enquiry",
		body: `${data.customerName} enquired about "${listing.title}"${lead.assignedToId ? "" : ". Nobody is assigned to it yet."}`,
		actionUrl: `/dashboard/leads?lead=${lead.id}`,
		priority: "HIGH",
		dedupeKey: `lead:${lead.id}:new`,
	});

	return lead;
};

// ─── READ ────────────────────────────────────────────────────

export const getMyLeads = async (userId: string, page: Page, filters: { stage?: LeadStage } = {}) => {
	const where: Prisma.LeadWhereInput = {
		assignedToId: userId,
		...(filters.stage ? { stage: filters.stage } : {}),
	};

	const [leads, total] = await Promise.all([
		prisma.lead.findMany({
			where,
			include: leadIncludes,
			orderBy: { createdAt: "desc" },
			skip: skipOf(page),
			take: page.limit,
		}),
		prisma.lead.count({ where }),
	]);

	return { leads, pagination: pageInfo(total, page) };
};

export const getCompanyLeads = async (
	companyId: string,
	page: Page,
	filters: { stage?: LeadStage; assignedToId?: string } = {},
) => {
	const where: Prisma.LeadWhereInput = {
		companyId,
		...(filters.stage ? { stage: filters.stage } : {}),
		...(filters.assignedToId ? { assignedToId: filters.assignedToId } : {}),
	};

	const [leads, total] = await Promise.all([
		prisma.lead.findMany({
			where,
			include: leadIncludes,
			orderBy: { createdAt: "desc" },
			skip: skipOf(page),
			take: page.limit,
		}),
		prisma.lead.count({ where }),
	]);

	return { leads, pagination: pageInfo(total, page) };
};

/** Whether a company member may see every lead in the company (owner/manager), or only their own (agent). */
const seesAllCompanyLeads = (requester: Requester) =>
	userHasCapability(requester.userId, requester.role, "leads.view_all_company");

/**
 * Who may open a lead:
 * - platform staff (read-only oversight; a reviewer only for companies/listings assigned to them);
 * - company members: owners/managers any lead of their company, agents only leads assigned to them.
 */
const loadLeadFor = async (id: string, requester: Requester, { write }: { write: boolean }) => {
	const lead = await prisma.lead.findUnique({
		where: { id },
		include: {
			company: { select: { assignedReviewerId: true } },
			listing: { select: { assignedReviewerId: true } },
		},
	});
	if (!lead) throw new AppError("Lead not found", 404);

	if (isPlatformStaff(requester.role)) {
		if (write) {
			throw new AppError("Platform staff can review leads but not act on them for the company.", 403);
		}
		if (
			requester.role === "platform_reviewer" &&
			lead.company.assignedReviewerId !== requester.userId &&
			lead.listing.assignedReviewerId !== requester.userId
		) {
			throw new AppError("This lead belongs to a company that is not assigned to you", 403);
		}
		return lead;
	}
	if (requester.companyId !== lead.companyId) {
		throw new AppError("You do not have permission to view this lead", 403);
	}
	if (lead.assignedToId !== requester.userId && !(await seesAllCompanyLeads(requester))) {
		throw new AppError("This lead is assigned to someone else", 403);
	}
	return lead;
};

export const getLeadById = async (id: string, requester: Requester) => {
	await loadLeadFor(id, requester, { write: false });
	return prisma.lead.findUnique({
		where: { id },
		include: {
			listing: {
				select: {
					id: true,
					title: true,
					publicRef: true,
					category: true,
					photoUrls: true,
					salePrice: true,
					annualRent: true,
					monthlyRent: true,
					dailyRate: true,
					charterRate: true,
					currency: true,
					approvalStatus: true,
					publicationStatus: true,
				},
			},
			company: { select: { id: true, name: true, leadSlaMinutes: true } },
			assignedTo: { select: { id: true, name: true, email: true } },
			activities: {
				orderBy: { createdAt: "desc" },
				include: { actor: { select: { id: true, name: true } } },
			},
			followUps: {
				orderBy: { scheduledAt: "asc" },
				include: { createdBy: { select: { id: true, name: true } } },
			},
			dealClaims: {
				select: {
					id: true,
					status: true,
					dealType: true,
					value: true,
					currency: true,
					createdAt: true,
				},
			},
		},
	});
};

/** The alerts about a lead that are dealt with once the customer has been contacted. */
const answeredAlerts = (id: string) => [`lead:${id}:response`, `lead:${id}:new`, `lead:${id}:assigned`];

// ─── UPDATE ──────────────────────────────────────────────────

/** Ways of reaching the customer that count as a response (a status change alone does not). */
export const CONTACT_TYPES = ["CALL", "WHATSAPP", "EMAIL", "MEETING"] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];
const isContact = (type: string): type is ContactType => (CONTACT_TYPES as readonly string[]).includes(type);

/** Records a contact with the customer: who, how and when. The first one is the lead's first response. */
const recordContact = async (
	tx: Prisma.TransactionClient,
	lead: { id: string; stage: string; firstRespondedAt: Date | null },
	actorId: string,
	type: ContactType,
	note?: string,
) => {
	const now = new Date();
	const activity = await tx.leadActivity.create({
		data: {
			leadId: lead.id,
			actorId,
			type,
			note: note?.trim() || null,
			metadata: { kind: "contact" },
		},
	});
	await tx.lead.update({
		where: { id: lead.id },
		data: {
			lastActivityAt: now,
			...(!lead.firstRespondedAt ? { firstRespondedAt: now } : {}),
			...(lead.stage === "NEW" ? { stage: "CONTACTED" } : {}),
		},
	});
	return activity;
};

/**
 * Moves a lead to another stage. Changing the stage is not itself a response:
 * moving an unanswered lead to Contacted needs the contact it is based on
 * (how the customer was reached), which is logged with it. Lost needs a reason.
 */
export const updateLeadStage = async (
	id: string,
	stage: LeadStage,
	requester: Requester,
	note?: string,
	contact?: { type: ContactType; note?: string },
) => {
	const lead = await loadLeadFor(id, requester, { write: true });
	const previousStage = lead.stage;
	if (previousStage === stage && !contact) {
		return prisma.lead.findUnique({ where: { id }, include: leadIncludes });
	}

	if (stage === "CONTACTED" && !lead.firstRespondedAt && !contact) {
		throw new AppError(
			"Log how you contacted the customer (call, WhatsApp, email or meeting) to mark this lead as contacted.",
			400,
		);
	}
	if (stage === "LOST" && previousStage !== "LOST" && !note?.trim()) {
		throw new AppError("Please give a reason for marking this lead as lost.", 400);
	}

	const updated = await prisma.$transaction(async (tx) => {
		if (contact) await recordContact(tx, lead, requester.userId, contact.type, contact.note);
		const row = await tx.lead.update({
			where: { id },
			data: {
				stage,
				lastActivityAt: new Date(),
				...(CLOSED_STAGES.includes(stage)
					? { outcome: stage.toLowerCase(), outcomeNote: note?.trim() || null }
					: { outcome: null, outcomeNote: null }),
			},
			include: leadIncludes,
		});
		if (previousStage !== stage) {
			await tx.leadActivity.create({
				data: {
					leadId: id,
					actorId: requester.userId,
					type: "STAGE_CHANGE",
					note: note?.trim() || null,
					metadata: { from: previousStage, to: stage },
				},
			});
		}
		return row;
	});

	if (contact) await resolveNotifications(answeredAlerts(id));
	if (CLOSED_STAGES.includes(stage)) {
		await resolveNotifications([...answeredAlerts(id), `lead:${id}:followup`, `lead:${id}:unassigned`]);
	}
	return updated;
};

/** Logs a contact (call, WhatsApp, email, meeting) or a note on a lead. */
export const addLeadActivity = async (id: string, requester: Requester, type: string, note?: string) => {
	const lead = await loadLeadFor(id, requester, { write: true });
	if (type === "NOTE" && !note?.trim()) throw new AppError("Write the note first.", 400);

	const activity = await prisma.$transaction(async (tx) => {
		if (isContact(type)) return recordContact(tx, lead, requester.userId, type, note);
		await tx.lead.update({
			where: { id },
			data: { lastActivityAt: new Date() },
		});
		return tx.leadActivity.create({
			data: {
				leadId: id,
				actorId: requester.userId,
				type: "NOTE",
				note: note?.trim(),
			},
		});
	});

	if (isContact(type)) await resolveNotifications(answeredAlerts(id));
	return activity;
};

export const assignLead = async (id: string, assigneeId: string, requester: Requester) => {
	const lead = await loadLeadFor(id, requester, { write: true });

	// A lead (and the customer's contact details) must stay inside the company.
	const assignee = await prisma.user.findUnique({
		where: { id: assigneeId },
		select: { companyId: true, banned: true, name: true, role: true },
	});
	if (!assignee || assignee.companyId !== lead.companyId || assignee.banned) {
		throw new AppError("A lead can only be assigned to an active member of the same company", 400);
	}
	if (requester.role === "company_manager" && assignee.role !== "agent" && assigneeId !== requester.userId) {
		throw new AppError("A manager can assign a lead to an agent or to themselves", 403);
	}
	if (lead.assignedToId === assigneeId) {
		return prisma.lead.findUnique({ where: { id }, include: leadIncludes });
	}

	const updated = await prisma.$transaction(async (tx) => {
		const row = await tx.lead.update({
			where: { id },
			data: { assignedToId: assigneeId },
			include: leadIncludes,
		});
		await tx.leadActivity.create({
			data: {
				leadId: id,
				actorId: requester.userId,
				type: "ASSIGNMENT",
				note: `Assigned to ${assignee.name}`,
				metadata: { from: lead.assignedToId, to: assigneeId },
			},
		});
		await tx.auditLog.create({
			data: {
				actorId: requester.userId,
				companyId: lead.companyId,
				action: lead.assignedToId ? "lead.reassigned" : "lead.assigned",
				entityType: "lead",
				entityId: id,
				previousValue: { assignedToId: lead.assignedToId },
				newValue: { assignedToId: assigneeId, assignedTo: assignee.name },
			},
		});
		return row;
	});
	await resolveNotifications(`lead:${id}:unassigned`);
	// The person who had the lead is done with it; the new one hears about it.
	if (lead.assignedToId) {
		await resolveNotifications([...answeredAlerts(id), `lead:${id}:followup`], lead.assignedToId);
	}
	if (assigneeId !== requester.userId) {
		await notify({
			userIds: [assigneeId],
			type: "lead_assigned",
			title: "Lead assigned to you",
			body: `You now handle the enquiry from ${updated.customerName} about "${updated.listing.title}"`,
			actionUrl: `/dashboard/leads?lead=${id}`,
			priority: "HIGH",
			dedupeKey: `lead:${id}:assigned`,
		});
	}
	return updated;
};

// ─── FOLLOW-UPS ──────────────────────────────────────────────

/** The lead's next follow-up is the earliest one still open. */
const refreshNextFollowUp = async (tx: Prisma.TransactionClient, leadId: string) => {
	const next = await tx.followUp.findFirst({
		where: { leadId, completedAt: null, cancelled: false },
		orderBy: { scheduledAt: "asc" },
		select: { scheduledAt: true },
	});
	await tx.lead.update({
		where: { id: leadId },
		data: { nextFollowUpAt: next?.scheduledAt ?? null },
	});
};

export const scheduleFollowUp = async (id: string, requester: Requester, scheduledAt: Date, note?: string) => {
	const lead = await loadLeadFor(id, requester, { write: true });
	if (CLOSED_STAGES.includes(lead.stage))
		throw new AppError("This lead is closed; reopen it to plan a follow-up.", 400);
	return prisma.$transaction(async (tx) => {
		const followUp = await tx.followUp.create({
			data: {
				leadId: id,
				createdById: requester.userId,
				scheduledAt,
				note: note?.trim() || null,
			},
		});
		await tx.leadActivity.create({
			data: {
				leadId: id,
				actorId: requester.userId,
				type: "FOLLOW_UP_SCHEDULED",
				note: note?.trim() || null,
				metadata: {
					followUpId: followUp.id,
					scheduledAt: scheduledAt.toISOString(),
				},
			},
		});
		await tx.lead.update({
			where: { id },
			data: { lastActivityAt: new Date() },
		});
		await refreshNextFollowUp(tx, id);
		return followUp;
	});
};

export const updateFollowUp = async (
	id: string,
	followUpId: string,
	requester: Requester,
	change: {
		action: "complete" | "reschedule" | "cancel";
		scheduledAt?: Date;
		note?: string;
	},
) => {
	const lead = await loadLeadFor(id, requester, { write: true });
	const followUp = await prisma.followUp.findFirst({
		where: { id: followUpId, leadId: id },
	});
	if (!followUp) throw new AppError("Follow-up not found", 404);
	if (followUp.completedAt || followUp.cancelled) throw new AppError("This follow-up is already closed.", 400);
	const newDate = change.action === "reschedule" ? change.scheduledAt : undefined;
	if (change.action === "reschedule" && !newDate) throw new AppError("Choose the new date and time.", 400);
	if (change.action === "reschedule" && CLOSED_STAGES.includes(lead.stage)) {
		throw new AppError("This lead is closed; reopen it to move a follow-up.", 400);
	}

	const result = await prisma.$transaction(async (tx) => {
		const row = await tx.followUp.update({
			where: { id: followUpId },
			data:
				// The plan note stays as written; the outcome is kept on the "done" history entry.
				change.action === "complete"
					? { completedAt: new Date() }
					: change.action === "cancel"
						? { cancelled: true }
						: { scheduledAt: newDate },
		});
		if (change.action !== "cancel") {
			await tx.leadActivity.create({
				data: {
					leadId: id,
					actorId: requester.userId,
					type: change.action === "complete" ? "FOLLOW_UP_COMPLETED" : "FOLLOW_UP_SCHEDULED",
					note: change.note?.trim() || null,
					metadata: {
						followUpId,
						...(newDate
							? {
									scheduledAt: newDate.toISOString(),
									rescheduledFrom: followUp.scheduledAt.toISOString(),
								}
							: {}),
					},
				},
			});
		}
		await tx.lead.update({
			where: { id },
			data: { lastActivityAt: new Date() },
		});
		await refreshNextFollowUp(tx, id);
		return row;
	});
	await resolveNotifications([`lead:${id}:followup`]);
	return result;
};
