import type { CompanyCategory, Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";
import { toCsv } from "../listings/listings.admin.js";

/**
 * Audit Log (PDF Change 20): who changed what, with before/after values,
 * the reason, and UAE (GST) time. Filterable and exportable.
 */

/** Small, routine changes; everything else is a major change. */
const MINOR_ACTIONS = [
	"listing.updated",
	"listing.reviewer_assigned",
	"company.reviewer_assigned",
	"company.profile_updated",
	"invitation.sent",
	"invitation.accepted",
	"invitation.revoked",
	"lead.reassigned",
	"lead.assigned",
	"config.scores_recalculated",
];

export type AuditQuery = {
	page?: number;
	limit?: number;
	entityType?: string;
	entityId?: string;
	actorId?: string;
	companyId?: string;
	category?: CompanyCategory;
	action?: string;
	severity?: "major" | "minor";
	from?: Date;
	to?: Date;
};

const buildWhere = async (q: AuditQuery): Promise<Prisma.AuditLogWhereInput> => {
	const and: Prisma.AuditLogWhereInput[] = [];
	if (q.entityType) and.push({ entityType: q.entityType });
	if (q.entityId) and.push({ entityId: q.entityId });
	if (q.actorId) and.push({ actorId: q.actorId });
	if (q.companyId) and.push({ OR: [{ companyId: q.companyId }, { entityId: q.companyId }] });
	if (q.action) and.push({ action: { contains: q.action, mode: "insensitive" } });
	if (q.severity === "minor") and.push({ action: { in: MINOR_ACTIONS } });
	if (q.severity === "major") and.push({ action: { notIn: MINOR_ACTIONS } });
	if (q.from || q.to)
		and.push({
			createdAt: {
				...(q.from ? { gte: q.from } : {}),
				...(q.to ? { lte: q.to } : {}),
			},
		});
	if (q.category) {
		// Events of companies in that category (company, listing, deal and team events all carry companyId).
		const companies = await prisma.company.findMany({
			where: { category: q.category },
			select: { id: true },
		});
		const ids = companies.map((c) => c.id);
		and.push({ OR: [{ companyId: { in: ids } }, { entityId: { in: ids } }] });
	}
	return and.length ? { AND: and } : {};
};

/** Human names for the records events point at (listing title, company, person, deal). */
const describeRecords = async (entries: { entityType: string; entityId: string; companyId: string | null }[]) => {
	const ids = (type: string) => [...new Set(entries.filter((e) => e.entityType === type).map((e) => e.entityId))];
	const companyIds = [
		...new Set([...entries.map((e) => e.companyId).filter((v): v is string => !!v), ...ids("company")]),
	];
	const [listings, companies, users, deals] = await Promise.all([
		prisma.listing.findMany({
			where: { id: { in: ids("listing") } },
			select: { id: true, title: true, publicRef: true },
		}),
		prisma.company.findMany({
			where: { id: { in: companyIds } },
			select: { id: true, name: true },
		}),
		prisma.user.findMany({
			where: { id: { in: ids("user") } },
			select: { id: true, name: true, email: true },
		}),
		prisma.dealClaim.findMany({
			where: { id: { in: ids("deal") } },
			select: { id: true, listing: { select: { title: true } } },
		}),
	]);
	const label = new Map<string, string>();
	for (const l of listings) label.set(`listing:${l.id}`, `${l.title} (${l.publicRef})`);
	for (const c of companies) label.set(`company:${c.id}`, c.name);
	for (const u of users) label.set(`user:${u.id}`, `${u.name} (${u.email})`);
	for (const d of deals) label.set(`deal:${d.id}`, `Deal on ${d.listing.title}`);
	const companyName = new Map(companies.map((c) => [c.id, c.name]));
	return { label, companyName };
};

const enrich = async <
	T extends {
		entityType: string;
		entityId: string;
		companyId: string | null;
		action: string;
	},
>(
	entries: T[],
) => {
	const { label, companyName } = await describeRecords(entries);
	return entries.map((e) => ({
		...e,
		severity: MINOR_ACTIONS.includes(e.action) ? ("minor" as const) : ("major" as const),
		recordLabel: label.get(`${e.entityType}:${e.entityId}`) ?? null,
		companyName: e.companyId
			? (companyName.get(e.companyId) ?? null)
			: e.entityType === "company"
				? (companyName.get(e.entityId) ?? null)
				: null,
	}));
};

export const getAuditLog = async (q: AuditQuery) => {
	const page = Math.max(1, q.page ?? 1);
	const limit = Math.min(100, Math.max(1, q.limit ?? 50));
	const where = await buildWhere(q);
	const [entries, total, actors] = await Promise.all([
		prisma.auditLog.findMany({
			where,
			orderBy: { createdAt: "desc" },
			skip: (page - 1) * limit,
			take: limit,
			include: {
				actor: { select: { id: true, name: true, email: true, role: true } },
			},
		}),
		prisma.auditLog.count({ where }),
		// Choices for the "Person" filter: everyone who has done something recorded.
		prisma.user.findMany({
			where: { auditLogs: { some: {} } },
			select: { id: true, name: true, email: true },
			orderBy: { name: "asc" },
			take: 300,
		}),
	]);
	return {
		entries: await enrich(entries),
		actors,
		pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
	};
};

const GST = (d: Date) =>
	`${d.toLocaleString("en-GB", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })} GST`;

export const exportAuditLogCsv = async (q: AuditQuery) => {
	const where = await buildWhere(q);
	const rows = await prisma.auditLog.findMany({
		where,
		orderBy: { createdAt: "desc" },
		take: 5000,
		include: { actor: { select: { name: true, email: true, role: true } } },
	});
	const entries = await enrich(rows);
	return toCsv(
		[
			"Time (GST)",
			"Event",
			"Type",
			"Record type",
			"Record",
			"Record ID",
			"Company",
			"Person",
			"Person email",
			"Role",
			"Reason",
			"Before",
			"After",
		],
		entries.map((e) => [
			GST(e.createdAt),
			e.action,
			e.severity,
			e.entityType,
			e.recordLabel ?? "",
			e.entityId,
			e.companyName ?? "",
			e.actor?.name ?? "",
			e.actor?.email ?? "",
			e.actor?.role ?? "",
			e.reason ?? "",
			e.previousValue ? JSON.stringify(e.previousValue) : "",
			e.newValue ? JSON.stringify(e.newValue) : "",
		]),
	);
};
