import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { toPublicUrl } from "../../lib/r2.js";
import { verifiedTotals } from "../deals/deals.service.js";
import { getCompanyById } from "./admin.service.js";

/**
 * Company 360 (PDF Part A 02): everything about one partner company on one
 * page — identity and documents, status and review history, team, listings by
 * state, enquiries and response quality, verified MDB deals and a timeline.
 */

const OPEN_STAGES = ["NEW", "CONTACTED", "QUALIFIED", "APPOINTMENT", "NEGOTIATION"];
const DAY = 24 * 60 * 60 * 1000;

/** Which bucket a listing falls in on the Company 360 listings tabs. */
const listingState = (l: { approvalStatus: string; publicationStatus: string; deletedAt: Date | null }) => {
	if (l.deletedAt || l.publicationStatus === "DELETED") return "deleted";
	if (l.approvalStatus === "REJECTED") return "rejected";
	if (["SUBMITTED", "PENDING_REVIEW", "CHANGES_REQUIRED", "DRAFT"].includes(l.approvalStatus)) return "pending";
	if (l.publicationStatus === "LIVE") return "live";
	if (l.publicationStatus === "SOLD_OUT") return "soldOut";
	return "paused";
};

export const getCompany360 = async (id: string) => {
	const company = await getCompanyById(id);
	if (!company) throw new AppError("Company not found", 404);

	const since = new Date(Date.now() - 90 * DAY);
	const [listings, leads, recentLeads, claims, totals, audit] = await Promise.all([
		prisma.listing.findMany({
			where: { companyId: id },
			orderBy: { createdAt: "desc" },
			take: 300,
			select: {
				id: true,
				title: true,
				publicRef: true,
				category: true,
				approvalStatus: true,
				publicationStatus: true,
				deletedAt: true,
				createdAt: true,
				photoUrls: true,
				salePrice: true,
				annualRent: true,
				monthlyRent: true,
				dailyRate: true,
				charterRate: true,
				currency: true,
				pendingChangesAt: true,
				creator: { select: { id: true, name: true } },
				_count: { select: { leads: true } },
			},
		}),
		prisma.lead.findMany({
			where: { companyId: id, createdAt: { gte: since } },
			select: {
				stage: true,
				createdAt: true,
				firstRespondedAt: true,
				nextFollowUpAt: true,
				isDuplicate: true,
				assignedToId: true,
			},
		}),
		prisma.lead.findMany({
			where: { companyId: id },
			orderBy: { createdAt: "desc" },
			take: 20,
			select: {
				id: true,
				createdAt: true,
				customerName: true,
				stage: true,
				firstRespondedAt: true,
				listing: { select: { title: true, publicRef: true } },
				assignedTo: { select: { name: true } },
			},
		}),
		prisma.dealClaim.findMany({
			where: { companyId: id },
			orderBy: { createdAt: "desc" },
			take: 50,
			select: {
				id: true,
				createdAt: true,
				dealType: true,
				value: true,
				currency: true,
				status: true,
				listing: { select: { title: true } },
				agent: { select: { name: true } },
			},
		}),
		verifiedTotals({ companyId: id }),
		prisma.auditLog.findMany({
			where: { OR: [{ companyId: id }, { entityId: id }] },
			orderBy: { createdAt: "desc" },
			take: 60,
			include: { actor: { select: { id: true, name: true } } },
		}),
	]);

	// ── Response quality (last 90 days, repeat enquiries excluded) ──
	const sla = company.leadSlaMinutes ?? 60;
	const now = Date.now();
	const valid = leads.filter((l) => !l.isDuplicate);
	const responded = valid.filter((l) => l.firstRespondedAt);
	const minutes = (l: { createdAt: Date; firstRespondedAt: Date | null }) =>
		(l.firstRespondedAt!.getTime() - l.createdAt.getTime()) / 60000;
	const windowClosed = valid.filter((l) => l.firstRespondedAt || now - l.createdAt.getTime() > sla * 60000);
	const byStage: Record<string, number> = {};
	for (const l of valid) byStage[l.stage] = (byStage[l.stage] ?? 0) + 1;

	// ── Team: listings created and enquiries assigned per member ──
	const team = company.users.map((u) => {
		const own = listings.filter((l) => l.creator.id === u.id && !l.deletedAt);
		const assigned = valid.filter((l) => l.assignedToId === u.id);
		const answered = assigned.filter((l) => l.firstRespondedAt);
		return {
			...u,
			listings: { total: own.length, live: own.filter((l) => listingState(l) === "live").length },
			leads: {
				total: assigned.length,
				open: assigned.filter((l) => OPEN_STAGES.includes(l.stage)).length,
				avgFirstResponseMinutes: answered.length
					? Math.round(answered.reduce((s, l) => s + minutes(l), 0) / answered.length)
					: null,
			},
		};
	});

	const counts: Record<string, number> = { live: 0, pending: 0, paused: 0, soldOut: 0, rejected: 0, deleted: 0 };
	const rows = listings.map((l) => {
		const state = listingState(l);
		counts[state] = (counts[state] ?? 0) + 1;
		const price = l.salePrice ?? l.annualRent ?? l.monthlyRent ?? l.dailyRate ?? l.charterRate;
		return {
			id: l.id,
			title: l.title,
			publicRef: l.publicRef,
			category: l.category,
			approvalStatus: l.approvalStatus,
			publicationStatus: l.publicationStatus,
			state,
			hasPendingChanges: !!l.pendingChangesAt,
			createdAt: l.createdAt,
			photo: l.photoUrls[0] ? toPublicUrl(l.photoUrls[0]) : null,
			price: price != null ? Number(price) : null,
			currency: l.currency,
			agent: l.creator,
			leads: l._count.leads,
		};
	});

	// ── One timeline: audit events and status changes, newest first ──
	const timeline = [
		...audit.map((a) => ({
			at: a.createdAt,
			kind: "audit" as const,
			action: a.action,
			entityType: a.entityType,
			entityId: a.entityId,
			actor: a.actor?.name ?? null,
			reason: a.reason,
			previousValue: a.previousValue,
			newValue: a.newValue,
		})),
		...(company.statusHistory as any[]).map((h) => ({
			at: h.createdAt,
			kind: "status" as const,
			action: `company.status ${h.fromStatus || "—"} → ${h.toStatus}`,
			entityType: "company",
			entityId: id,
			actor: h.actorName ?? null,
			reason: h.reason,
			previousValue: null,
			newValue: null,
		})),
	]
		.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
		.slice(0, 80);

	return {
		company,
		team,
		listings: { counts, rows },
		leads: {
			periodDays: 90,
			total: valid.length,
			byStage,
			open: valid.filter((l) => OPEN_STAGES.includes(l.stage)).length,
			slaMinutes: sla,
			avgFirstResponseMinutes: responded.length
				? Math.round(responded.reduce((s, l) => s + minutes(l), 0) / responded.length)
				: null,
			responseRate: windowClosed.length
				? valid.filter((l) => l.firstRespondedAt && minutes(l) <= sla).length / windowClosed.length
				: null,
			overdue: valid.filter((l) => !l.firstRespondedAt && OPEN_STAGES.includes(l.stage) && now - l.createdAt.getTime() > sla * 60000).length,
			followUpsOverdue: valid.filter((l) => l.nextFollowUpAt && OPEN_STAGES.includes(l.stage) && l.nextFollowUpAt.getTime() < now).length,
			recent: recentLeads,
		},
		deals: {
			totals,
			claims: claims.map((c) => ({ ...c, value: Number(c.value) })),
		},
		timeline,
	};
};
