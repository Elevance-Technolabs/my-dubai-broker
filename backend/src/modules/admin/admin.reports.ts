import type { CompanyCategory, LeadStage, Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";
import { DAY_MS, HOUR_MS, MINUTE_MS } from "../../utils/time.js";
import { OPEN_STAGES, QUALIFIED_STAGES } from "../leads/leads.constants.js";
import { ratio } from "../scoring/metrics.service.js";
import { DEFAULT_SLA_MINUTES, ResponseTally } from "../scoring/responseStats.js";

export type ReportQuery = {
	from?: Date;
	to?: Date;
	category?: CompanyCategory;
	companyId?: string;
};

/** What every part of the report is limited to. */
type Scope = {
	from: Date;
	to: Date;
	companyId?: string;
	category?: CompanyCategory;
	listing: Prisma.ListingWhereInput;
};

const MAX_ROWS = 5000;
const MAX_CHART_DAYS = 366;
const REVIEW_OVERDUE_MS = 48 * HOUR_MS;
const CONTACT_EVENTS = ["PHONE_REVEAL", "CALL_CLICK", "WHATSAPP_CLICK", "EMAIL_CLICK"];

const scopeOf = (q: ReportQuery): Scope => {
	const to = q.to ?? new Date();
	return {
		from: q.from ?? new Date(to.getTime() - 30 * DAY_MS),
		to,
		companyId: q.companyId,
		category: q.category,
		listing: { category: q.category, companyId: q.companyId },
	};
};

const dayOf = (date: Date) => date.toISOString().slice(0, 10);

const countBy = <T extends string>(rows: { key: T; count: number }[]) =>
	Object.fromEntries(rows.map((r) => [r.key, r.count]));

// ─── Loading ─────────────────────────────────────────────────

const loadCompanyCounts = async ({ from, to, companyId }: Scope) => {
	const [byStatus, newInRange] = await Promise.all([
		prisma.company.groupBy({ by: ["status"], where: { id: companyId }, _count: { _all: true } }),
		prisma.company.count({ where: { createdAt: { gte: from, lte: to }, id: companyId } }),
	]);
	return {
		byStatus: countBy(byStatus.map((r) => ({ key: r.status, count: r._count._all }))),
		newInRange,
	};
};

const loadListingCounts = async ({ from, to, listing: where }: Scope) => {
	const [byApproval, byPublication, byCategory, newInRange] = await Promise.all([
		prisma.listing.groupBy({ by: ["approvalStatus"], where, _count: { _all: true } }),
		prisma.listing.groupBy({ by: ["publicationStatus"], where, _count: { _all: true } }),
		prisma.listing.groupBy({ by: ["category"], where, _count: { _all: true } }),
		prisma.listing.count({ where: { ...where, createdAt: { gte: from, lte: to } } }),
	]);
	return {
		byApproval: countBy(byApproval.map((r) => ({ key: r.approvalStatus, count: r._count._all }))),
		byPublication: countBy(byPublication.map((r) => ({ key: r.publicationStatus, count: r._count._all }))),
		byCategory: countBy(byCategory.map((r) => ({ key: r.category, count: r._count._all }))),
		newInRange,
	};
};

const loadLeads = ({ from, to, listing }: Scope) =>
	prisma.lead.findMany({
		where: { createdAt: { gte: from, lte: to }, listing },
		select: {
			id: true,
			createdAt: true,
			stage: true,
			isDuplicate: true,
			firstRespondedAt: true,
			listingId: true,
			companyId: true,
			assignedToId: true,
			assignedTo: { select: { name: true } },
			company: { select: { leadSlaMinutes: true, name: true } },
		},
	});
type ReportLead = Awaited<ReturnType<typeof loadLeads>>[number];

const loadEvents = ({ from, to, listing }: Scope) =>
	prisma.performanceEvent.findMany({
		where: { createdAt: { gte: from, lte: to }, isStaff: false, isSuspicious: false, listing },
		select: { createdAt: true, eventType: true, listingId: true },
	});
type ReportEvent = Awaited<ReturnType<typeof loadEvents>>[number];

const loadDeals = async ({ from, to, companyId, category }: Scope) => {
	const where: Prisma.DealClaimWhereInput = {
		transactionDate: { gte: from, lte: to },
		companyId,
		...(category ? { listing: { category } } : {}),
	};
	const [approved, byStatus] = await Promise.all([
		prisma.dealClaim.findMany({
			where: { ...where, status: "APPROVED" },
			select: { companyId: true, agentId: true, dealType: true, currency: true, value: true },
		}),
		prisma.dealClaim.groupBy({ by: ["status"], where, _count: { _all: true } }),
	]);
	return { approved, byStatus: countBy(byStatus.map((r) => ({ key: r.status, count: r._count._all }))) };
};
type ApprovedDeal = Awaited<ReturnType<typeof loadDeals>>["approved"][number];

/** What needs attention right now, whatever period the report covers. */
const loadExceptions = async ({ listing }: Scope, now: number) => {
	const live: Prisma.ListingWhereInput = { ...listing, publicationStatus: "LIVE", deletedAt: null };
	const reviewCutoff = new Date(now - REVIEW_OVERDUE_MS);
	const [unanswered, overdueFollowUps, reviewsOverdue, availabilityOverdue, expiredButLive] = await Promise.all([
		prisma.lead.findMany({
			where: { firstRespondedAt: null, isDuplicate: false, stage: { in: OPEN_STAGES }, listing },
			select: { createdAt: true, company: { select: { leadSlaMinutes: true } } },
			take: MAX_ROWS,
		}),
		prisma.followUp.count({
			where: {
				completedAt: null,
				cancelled: false,
				scheduledAt: { lt: new Date(now) },
				lead: { stage: { in: OPEN_STAGES }, listing },
			},
		}),
		prisma.listing.count({
			where: {
				...listing,
				publicationStatus: { not: "DELETED" },
				deletedAt: null,
				OR: [
					{ approvalStatus: { in: ["SUBMITTED", "PENDING_REVIEW"] }, submittedAt: { lt: reviewCutoff } },
					{ approvalStatus: { notIn: ["SUBMITTED", "PENDING_REVIEW"] }, pendingChangesAt: { lt: reviewCutoff } },
				],
			},
		}),
		prisma.listing.count({ where: { ...live, availability: { nextConfirmDue: { lt: new Date(now) } } } }),
		prisma.listing.count({ where: { ...live, expiresAt: { lt: new Date(now) } } }),
	]);
	return {
		overdueResponses: unanswered.filter(
			(l) => l.createdAt.getTime() + (l.company.leadSlaMinutes ?? DEFAULT_SLA_MINUTES) * MINUTE_MS < now,
		).length,
		overdueFollowUps,
		reviewsOverdue,
		availabilityOverdue,
		expiredButLive,
	};
};

// ─── Calculating ─────────────────────────────────────────────

const summariseLeads = (all: ReportLead[], valid: ReportLead[], now: number) => {
	const response = new ResponseTally();
	const byStage: Partial<Record<LeadStage, number>> = {};
	for (const lead of valid) {
		response.add(lead, lead.company.leadSlaMinutes ?? undefined, now);
		byStage[lead.stage] = (byStage[lead.stage] ?? 0) + 1;
	}
	const qualified = valid.filter((l) => QUALIFIED_STAGES.includes(l.stage)).length;
	return {
		answered: response.answered,
		qualified,
		summary: {
			total: valid.length,
			duplicates: all.length - valid.length,
			byStage,
			responseRate: ratio(response.inTime, response.due),
			avgFirstResponseMinutes: response.averageMinutes,
			qualifiedRate: ratio(qualified, valid.length),
			won: byStage.WON ?? 0,
			lost: byStage.LOST ?? 0,
		},
	};
};

/** Views and enquiries, in total, per day and per listing. */
const summariseActivity = ({ from, to }: Scope, events: ReportEvent[], leads: ReportLead[]) => {
	const totals = { impressions: 0, views: 0, contacts: 0 };
	const perListing = new Map<string, { views: number; enquiries: number }>();
	const daily = new Map<string, { date: string; views: number; enquiries: number }>();
	const days = Math.min(MAX_CHART_DAYS, Math.ceil((to.getTime() - from.getTime()) / DAY_MS) + 1);
	for (let i = 0; i < days; i++) {
		const date = dayOf(new Date(from.getTime() + i * DAY_MS));
		daily.set(date, { date, views: 0, enquiries: 0 });
	}
	const count = (kind: "views" | "enquiries", listingId: string, at: Date) => {
		const listing = perListing.get(listingId) ?? { views: 0, enquiries: 0 };
		listing[kind]++;
		perListing.set(listingId, listing);
		const day = daily.get(dayOf(at));
		if (day) day[kind]++;
	};

	for (const event of events) {
		if (event.eventType === "IMPRESSION") totals.impressions++;
		else if (event.eventType === "LISTING_VIEW") {
			totals.views++;
			count("views", event.listingId, event.createdAt);
		} else if (CONTACT_EVENTS.includes(event.eventType)) totals.contacts++;
	}
	for (const lead of leads) count("enquiries", lead.listingId, lead.createdAt);

	return { totals, daily: [...daily.values()], perListing };
};

const loadTopListings = async (perListing: Map<string, { views: number; enquiries: number }>) => {
	const top = [...perListing].sort(([, a], [, b]) => b.enquiries - a.enquiries || b.views - a.views).slice(0, 10);
	const listings = await prisma.listing.findMany({
		where: { id: { in: top.map(([id]) => id) } },
		select: { id: true, title: true, publicRef: true, company: { select: { name: true } } },
	});
	const byId = new Map(listings.map((l) => [l.id, l]));
	return top.map(([id, { views, enquiries }]) => {
		const listing = byId.get(id);
		return {
			id,
			title: listing?.title ?? "—",
			publicRef: listing?.publicRef ?? "",
			company: listing?.company.name ?? "",
			views,
			enquiries,
			conversionRate: ratio(enquiries, views),
		};
	});
};

type Performer = { id: string; name: string; response: ResponseTally; won: number; deals: number };

const performerIn = (map: Map<string, Performer>, id: string, name: string) => {
	const entry = map.get(id) ?? { id, name, response: new ResponseTally(), won: 0, deals: 0 };
	map.set(id, entry);
	return entry;
};

const performerRow = ({ id, name, response, won, deals }: Performer) => ({
	id,
	name,
	enquiries: response.enquiries,
	responseRate: ratio(response.inTime, response.due),
	avgFirstResponseMinutes: response.averageMinutes,
	won,
	verifiedDeals: deals,
});

/** Companies and agents side by side; a company with live listings appears even without enquiries. */
const compare = async ({ listing }: Scope, leads: ReportLead[], deals: ApprovedDeal[], now: number) => {
	const companies = new Map<string, Performer>();
	const agents = new Map<string, Performer>();
	for (const lead of leads) {
		const performers = [performerIn(companies, lead.companyId, lead.company.name)];
		if (lead.assignedToId) performers.push(performerIn(agents, lead.assignedToId, lead.assignedTo?.name ?? "—"));
		for (const performer of performers) {
			performer.response.add(lead, lead.company.leadSlaMinutes ?? undefined, now);
			if (lead.stage === "WON") performer.won++;
		}
	}
	for (const deal of deals) {
		for (const performer of [companies.get(deal.companyId), agents.get(deal.agentId)]) {
			if (performer) performer.deals++;
		}
	}

	const liveByCompany = await prisma.listing.groupBy({
		by: ["companyId"],
		where: { ...listing, publicationStatus: "LIVE", deletedAt: null },
		_count: { _all: true },
	});
	const live = new Map(liveByCompany.map((r) => [r.companyId, r._count._all]));
	const withoutEnquiries = await prisma.company.findMany({
		where: { id: { in: [...live.keys()].filter((id) => !companies.has(id)) } },
		select: { id: true, name: true },
	});
	for (const company of withoutEnquiries) performerIn(companies, company.id, company.name);

	return {
		companyComparison: [...companies.values()]
			.map((p) => ({ ...performerRow(p), liveListings: live.get(p.id) ?? 0 }))
			.sort((a, b) => b.enquiries - a.enquiries || b.liveListings - a.liveListings)
			.slice(0, 25),
		agentComparison: [...agents.values()]
			.map(performerRow)
			.sort((a, b) => b.enquiries - a.enquiries)
			.slice(0, 25),
	};
};

/** Verified value per kind of deal and currency (amounts in different currencies are never added up). */
const dealTotals = (deals: ApprovedDeal[]) => {
	const totals = new Map<string, { dealType: string; currency: string; count: number; value: number }>();
	for (const { dealType, currency, value } of deals) {
		const key = `${dealType}|${currency}`;
		const total = totals.get(key) ?? { dealType, currency, count: 0, value: 0 };
		total.count++;
		total.value += Number(value);
		totals.set(key, total);
	}
	return [...totals.values()];
};

// ─── Report ──────────────────────────────────────────────────

export const getReportSummary = async (q: ReportQuery) => {
	const scope = scopeOf(q);
	const now = Date.now();
	const [companies, listings, allLeads, events, deals, exceptions] = await Promise.all([
		loadCompanyCounts(scope),
		loadListingCounts(scope),
		loadLeads(scope),
		loadEvents(scope),
		loadDeals(scope),
		loadExceptions(scope, now),
	]);

	const validLeads = allLeads.filter((l) => !l.isDuplicate);
	const leads = summariseLeads(allLeads, validLeads, now);
	const { totals, daily, perListing } = summariseActivity(scope, events, validLeads);
	const [topListings, comparison] = await Promise.all([
		loadTopListings(perListing),
		compare(scope, validLeads, deals.approved, now),
	]);

	return {
		range: { from: scope.from, to: scope.to },
		generatedAt: new Date(),
		companies,
		listings,
		leads: leads.summary,
		performance: {
			...totals,
			enquiries: validLeads.length,
			clickThroughRate: ratio(totals.views, totals.impressions),
			conversionRate: ratio(validLeads.length, totals.views),
		},
		topListings,
		daily,
		funnel: [
			{ key: "impressions", label: "Seen in search", count: totals.impressions },
			{ key: "views", label: "Listing views", count: totals.views },
			{ key: "enquiries", label: "Enquiries", count: validLeads.length },
			{ key: "responded", label: "Responded", count: leads.answered },
			{ key: "qualified", label: "Qualified", count: leads.qualified },
			{ key: "won", label: "Won", count: leads.summary.won },
		],
		...comparison,
		verifiedDeals: { totals: dealTotals(deals.approved), byStatus: deals.byStatus },
		exceptions: { ...exceptions, rejectedDeals: deals.byStatus.REJECTED ?? 0 },
	};
};
