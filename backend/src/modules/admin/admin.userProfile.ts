import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { verifiedTotals } from "../deals/deals.service.js";

/**
 * User profile (PDF Part A 05, Owner Change 12): who the person is, their
 * company and role, the listings they own, their enquiry workload and
 * response performance, verified deals and account activity.
 *
 * Used by the Super Admin, and by a company owner / manager for their own
 * team (`companyId`): then the person must belong to that company, and the
 * profile also lists the leads assigned to them and their work on leads.
 */

const OPEN_STAGES = ["NEW", "CONTACTED", "QUALIFIED", "APPOINTMENT", "NEGOTIATION"];
const DAY = 24 * 60 * 60 * 1000;

export const getUserProfile = async (id: string, opts: { companyId?: string } = {}) => {
	const user = await prisma.user.findUnique({
		where: { id },
		select: {
			id: true,
			name: true,
			email: true,
			phone: true,
			role: true,
			banned: true,
			banReason: true,
			createdAt: true,
			emailVerified: true,
			brn: true,
			permissions: true,
			company: { select: { id: true, name: true, category: true, status: true, leadSlaMinutes: true } },
			agentProfile: { select: { displayName: true, languages: true, specialities: true } },
		},
	});
	if (!user || (opts.companyId && user.company?.id !== opts.companyId)) throw new AppError("User not found", 404);
	const forCompany = !!opts.companyId;

	const since = new Date(Date.now() - 90 * DAY);
	const [listings, leads, lastSession, activity, deals, reviewsDone, leadRows, leadWork] = await Promise.all([
		prisma.listing.findMany({
			where: { creatorId: id },
			orderBy: { createdAt: "desc" },
			take: 100,
			select: { id: true, title: true, publicRef: true, approvalStatus: true, publicationStatus: true, deletedAt: true, createdAt: true },
		}),
		prisma.lead.findMany({
			where: { assignedToId: id, createdAt: { gte: since } },
			select: { id: true, stage: true, createdAt: true, firstRespondedAt: true, nextFollowUpAt: true, isDuplicate: true },
		}),
		prisma.session.findFirst({ where: { userId: id }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
		prisma.auditLog.findMany({
			where: { OR: [{ actorId: id }, { entityId: id }] },
			orderBy: { createdAt: "desc" },
			take: 50,
			include: { actor: { select: { name: true } } },
		}),
		verifiedTotals({ agentId: id }),
		// For platform staff: how many review decisions they made.
		prisma.auditLog.count({
			where: {
				actorId: id,
				action: { in: ["listing.approval.approved", "listing.approval.rejected", "listing.approval.changes_required", "company.status.approved", "company.status.rejected", "company.status.changes_required", "deal.approved", "deal.rejected"] },
			},
		}),
		// Company view: the leads assigned to this person, newest first.
		forCompany
			? prisma.lead.findMany({
					where: { assignedToId: id, companyId: opts.companyId },
					orderBy: { createdAt: "desc" },
					take: 30,
					select: {
						id: true,
						customerName: true,
						stage: true,
						createdAt: true,
						firstRespondedAt: true,
						nextFollowUpAt: true,
						isDuplicate: true,
						listing: { select: { id: true, title: true, publicRef: true } },
					},
				})
			: Promise.resolve([]),
		// Company view: what this person did on leads (calls, notes, status changes, follow-ups).
		forCompany
			? prisma.leadActivity.findMany({
					where: { actorId: id, lead: { companyId: opts.companyId } },
					orderBy: { createdAt: "desc" },
					take: 50,
					select: {
						id: true,
						type: true,
						note: true,
						metadata: true,
						createdAt: true,
						lead: { select: { id: true, customerName: true } },
					},
				})
			: Promise.resolve([]),
	]);

	const sla = user.company?.leadSlaMinutes ?? 60;
	const now = Date.now();
	const valid = leads.filter((l) => !l.isDuplicate);
	const answered = valid.filter((l) => l.firstRespondedAt);
	const mins = (l: { createdAt: Date; firstRespondedAt: Date | null }) => (l.firstRespondedAt!.getTime() - l.createdAt.getTime()) / 60000;
	const closedWindow = valid.filter((l) => l.firstRespondedAt || now - l.createdAt.getTime() > sla * 60000);
	const byStage: Record<string, number> = {};
	for (const l of valid) byStage[l.stage] = (byStage[l.stage] ?? 0) + 1;

	const live = listings.filter((l) => !l.deletedAt && l.publicationStatus === "LIVE").length;
	const pending = listings.filter((l) => !l.deletedAt && ["SUBMITTED", "PENDING_REVIEW", "CHANGES_REQUIRED", "DRAFT"].includes(l.approvalStatus)).length;

	return {
		user,
		lastActiveAt: lastSession?.updatedAt ?? null,
		listings: { total: listings.filter((l) => !l.deletedAt).length, live, pending, rows: listings.slice(0, 20) },
		leads: {
			periodDays: 90,
			total: valid.length,
			open: valid.filter((l) => OPEN_STAGES.includes(l.stage)).length,
			byStage,
			slaMinutes: sla,
			avgFirstResponseMinutes: answered.length ? Math.round(answered.reduce((s, l) => s + mins(l), 0) / answered.length) : null,
			responseRate: closedWindow.length
				? valid.filter((l) => l.firstRespondedAt && mins(l) <= sla).length / closedWindow.length
				: null,
			overdue: valid.filter((l) => !l.firstRespondedAt && OPEN_STAGES.includes(l.stage) && now - l.createdAt.getTime() > sla * 60000).length,
			followUpsOverdue: valid.filter((l) => l.nextFollowUpAt && OPEN_STAGES.includes(l.stage) && l.nextFollowUpAt.getTime() < now).length,
		},
		deals,
		reviewsDone,
		...(forCompany
			? {
					leadRows: leadRows.map((l) => ({
						...l,
						overdue: !l.firstRespondedAt && OPEN_STAGES.includes(l.stage) && now - l.createdAt.getTime() > sla * 60000,
					})),
					leadWork,
				}
			: {}),
		activity: activity.map((a) => ({
			at: a.createdAt,
			action: a.action,
			entityType: a.entityType,
			entityId: a.entityId,
			actor: a.actor?.name ?? null,
			reason: a.reason,
			previousValue: a.previousValue,
			newValue: a.newValue,
		})),
	};
};
