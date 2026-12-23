import type { CompanyCategory, LeadStage, Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";
import { dateRange } from "../../utils/time.js";
import { OPEN_STAGES } from "../leads/leads.constants.js";
import { ratio } from "../scoring/metrics.service.js";

const MAX_ROWS = 5000;

// ─── Leads ────────────────────────────────────────────────────

export type AdminLeadQuery = {
	page?: number;
	limit?: number;
	companyId?: string;
	stage?: LeadStage;
	assignedToId?: string;
	overdueOnly?: boolean;
	search?: string;
	dateFrom?: Date;
	dateTo?: Date;
	category?: CompanyCategory;
	/** Where the enquiry came from (form name / UTM source). */
	source?: string;
	/** unanswered = open with no logged contact yet; overdue = that, past the company window; answered. */
	response?: "unanswered" | "overdue" | "answered";
	/** Next follow-up: overdue, due today, or upcoming. */
	followUp?: "overdue" | "today" | "upcoming";
	/** A reviewer only sees leads of companies or listings assigned to them. */
	assignedTo?: string;
};

export const loadAdminLeads = async (q: AdminLeadQuery) => {
	const createdAt = dateRange(q.dateFrom, q.dateTo);
	const now = new Date();
	const endOfToday = new Date(now);
	endOfToday.setHours(23, 59, 59, 999);
	const where: Prisma.LeadWhereInput = {
		...(q.assignedTo
			? {
					OR: [{ company: { assignedReviewerId: q.assignedTo } }, { listing: { assignedReviewerId: q.assignedTo } }],
				}
			: {}),
		...(q.companyId ? { companyId: q.companyId } : {}),
		...(q.category ? { listing: { category: q.category } } : {}),
		...(q.source ? { AND: [{ OR: [{ sourceForm: q.source }, { utmSource: q.source }] }] } : {}),
		...(q.response === "answered" ? { firstRespondedAt: { not: null } } : {}),
		...(q.response === "unanswered" || q.response === "overdue"
			? { firstRespondedAt: null, stage: { in: OPEN_STAGES } }
			: {}),
		...(q.followUp === "overdue" ? { nextFollowUpAt: { lt: now }, stage: { in: OPEN_STAGES } } : {}),
		...(q.followUp === "today" ? { nextFollowUpAt: { gte: now, lte: endOfToday } } : {}),
		...(q.followUp === "upcoming" ? { nextFollowUpAt: { gt: endOfToday } } : {}),
		...(q.stage ? { stage: q.stage } : {}),
		...(q.assignedToId === "unassigned"
			? { assignedToId: null }
			: q.assignedToId
				? { assignedToId: q.assignedToId }
				: {}),
		...(createdAt ? { createdAt } : {}),
	};
	// Search is an OR as well: kept in AND so it never replaces the reviewer rule above.
	if (q.search) {
		const search: Prisma.LeadWhereInput = {
			OR: [
				{ customerName: { contains: q.search, mode: "insensitive" } },
				{ customerEmail: { contains: q.search, mode: "insensitive" } },
				{ customerPhone: { contains: q.search } },
				{ id: q.search },
				{ listing: { title: { contains: q.search, mode: "insensitive" } } },
				{ listing: { publicRef: { contains: q.search, mode: "insensitive" } } },
			],
		};
		where.AND = [...((where.AND as Prisma.LeadWhereInput[]) ?? []), search];
	}
	const leads = await prisma.lead.findMany({
		where,
		orderBy: { createdAt: "desc" },
		take: MAX_ROWS,
		select: {
			id: true,
			createdAt: true,
			stage: true,
			customerName: true,
			customerEmail: true,
			customerPhone: true,
			isDuplicate: true,
			firstRespondedAt: true,
			lastActivityAt: true,
			nextFollowUpAt: true,
			sourcePage: true,
			sourceForm: true,
			utmSource: true,
			company: { select: { id: true, name: true, leadSlaMinutes: true } },
			listing: {
				select: { id: true, title: true, publicRef: true, category: true },
			},
			assignedTo: { select: { id: true, name: true, banned: true } },
		},
	});
	const nowMs = now.getTime();
	return leads.map((l) => {
		const sla = l.company.leadSlaMinutes ?? 60;
		const responseMinutes = l.firstRespondedAt
			? Math.round((l.firstRespondedAt.getTime() - l.createdAt.getTime()) / 60000)
			: null;
		const waitingMinutes = Math.round((nowMs - l.createdAt.getTime()) / 60000);
		const open = OPEN_STAGES.includes(l.stage);
		return {
			...l,
			slaMinutes: sla,
			responseMinutes,
			// How long past the response window an unanswered lead is.
			overdueMinutes: !l.firstRespondedAt && open && waitingMinutes > sla ? waitingMinutes - sla : null,
			followUpOverdue: !!l.nextFollowUpAt && open && l.nextFollowUpAt.getTime() < nowMs,
			// No response yet and past the company's response window.
			overdue: !l.firstRespondedAt && OPEN_STAGES.includes(l.stage) && waitingMinutes > sla,
			respondedWithinSla: responseMinutes != null ? responseMinutes <= sla : null,
			// Answered, or the response window has already passed.
			windowClosed: responseMinutes != null || waitingMinutes > sla,
		};
	});
};

export const getAdminLeads = async (q: AdminLeadQuery) => {
	const all = await loadAdminLeads(q);
	const rows = q.overdueOnly || q.response === "overdue" ? all.filter((l) => l.overdue) : all;
	const responded = all.filter((l) => l.responseMinutes != null);
	// Choices for the Agent and Source filters, from the leads in view.
	const agents = new Map<string, string>();
	const sources = new Set<string>();
	for (const l of all) {
		if (l.assignedTo) agents.set(l.assignedTo.id, l.assignedTo.name);
		const source = l.sourceForm ?? l.utmSource;
		if (source) sources.add(source);
	}
	const byStage: Record<string, number> = {};
	for (const l of all) byStage[l.stage] = (byStage[l.stage] ?? 0) + 1;
	const page = Math.max(1, q.page ?? 1);
	const limit = Math.min(100, Math.max(1, q.limit ?? 25));
	return {
		leads: rows.slice((page - 1) * limit, page * limit),
		summary: {
			total: all.length,
			newLeads: byStage.NEW ?? 0,
			unassigned: all.filter((l) => !l.assignedTo || l.assignedTo.banned).length,
			overdue: all.filter((l) => l.overdue).length,
			duplicates: all.filter((l) => l.isDuplicate).length,
			avgFirstResponseMinutes: responded.length
				? Math.round(responded.reduce((s, l) => s + (l.responseMinutes ?? 0), 0) / responded.length)
				: null,
			responseRate: ratio(all.filter((l) => l.respondedWithinSla).length, all.filter((l) => l.windowClosed).length),
			byStage,
			followUpsOverdue: all.filter((l) => l.followUpOverdue).length,
			agents: [...agents].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
			sources: [...sources].sort(),
		},
		pagination: {
			total: rows.length,
			page,
			limit,
			totalPages: Math.ceil(rows.length / limit),
		},
	};
};
