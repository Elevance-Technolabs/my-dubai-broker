import {
	type CompanyCategory,
	type Currency,
	type DealClaimStatus,
	type DealType,
	Prisma,
} from "../../../generated/prisma/client.js";
import { notify, resolveNotifications } from "../../lib/notify.js";
import { createPresignedGetUrl } from "../../lib/r2.js";
import { isPlatformStaff, userHasCapability } from "../../middleware/permissions.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { Requester } from "../../utils/request.js";
import { DAY_MS } from "../../utils/time.js";
import { withAttachedUploads } from "../uploads/uploads.service.js";
import { staffFor } from "../users/users.repository.js";

/**
 * Verified MDB-generated transactions (PDF Part A 04 + Part B Change 11).
 *
 * An agent reports a closed deal against one enquiry that came through My
 * Dubai Broker. The platform checks the evidence and the lead origin, then
 * approves, rejects or asks for more evidence. Only approved claims count;
 * a lead marked Won or a listing marked sold never counts by itself.
 */

/** Claims still in play (block a second claim on the same sale). */
const OPEN_OR_APPROVED: DealClaimStatus[] = ["SUBMITTED", "MORE_INFO_REQUIRED", "APPROVED"];

export type EvidenceFile = {
	key: string;
	name: string;
	contentType: string;
	size: number;
};

const claimInclude = {
	lead: {
		select: {
			id: true,
			customerName: true,
			createdAt: true,
			stage: true,
			sourceForm: true,
			isDuplicate: true,
		},
	},
	listing: {
		select: { id: true, title: true, publicRef: true, category: true },
	},
	company: { select: { id: true, name: true, assignedReviewerId: true } },
	agent: { select: { id: true, name: true, email: true } },
	submittedBy: { select: { id: true, name: true } },
	reviewer: { select: { id: true, name: true } },
} satisfies Prisma.DealClaimInclude;

type ClaimRow = Prisma.DealClaimGetPayload<{ include: typeof claimInclude }>;

/** Evidence is listed by name and size only; files are opened through a short-lived, logged link. */
const mapClaim = (c: ClaimRow) => ({
	...c,
	value: Number(c.value),
	evidence: ((c.evidence as EvidenceFile[] | null) ?? []).map((f, index) => ({
		index,
		name: f.name,
		contentType: f.contentType,
		size: f.size,
	})),
	company: { id: c.company.id, name: c.company.name },
});

// ─── Access ──────────────────────────────────────────────────

const canManageCompanyLeads = (r: Requester) => userHasCapability(r.userId, r.role, "leads.view_all_company");

/** Staff (reviewers only for assigned companies), the company's owners/managers, or the agent/submitter themselves. */
const assertClaimAccess = async (claim: ClaimRow, r: Requester) => {
	if (isPlatformStaff(r.role)) {
		if (r.role === "platform_reviewer" && claim.company.assignedReviewerId !== r.userId) {
			throw new AppError("This claim belongs to a company that is not assigned to you", 403);
		}
		return;
	}
	if (r.companyId !== claim.companyId) throw new AppError("You do not have permission to view this claim", 403);
	if (claim.agentId === r.userId || claim.submittedById === r.userId) return;
	if (!(await canManageCompanyLeads(r))) throw new AppError("You do not have permission to view this claim", 403);
};

const loadClaim = async (id: string) => {
	const claim = await prisma.dealClaim.findUnique({
		where: { id },
		include: claimInclude,
	});
	if (!claim) throw new AppError("Claim not found", 404);
	return claim;
};

// ─── Submit / correct (company side) ─────────────────────────

export type ClaimInput = {
	leadId: string;
	dealType: DealType;
	value: number;
	currency: Currency;
	transactionDate: Date;
	notes?: string;
	evidence: { uploadId: string; name: string }[];
};

/** Blocks a second claim on the same underlying transaction. */
const assertNotDuplicate = async (
	input: Pick<ClaimInput, "dealType" | "value" | "transactionDate">,
	listingId: string,
	excludeId?: string,
) => {
	const others = await prisma.dealClaim.findMany({
		where: {
			listingId,
			status: { in: OPEN_OR_APPROVED },
			...(excludeId ? { id: { not: excludeId } } : {}),
		},
		select: { dealType: true, value: true, transactionDate: true },
	});
	// A property, car, yacht or aircraft is sold once.
	if (input.dealType === "SALE" && others.some((o) => o.dealType === "SALE")) {
		throw new AppError(
			"A sale has already been reported for this listing. Contact the platform if this is a correction.",
			409,
		);
	}
	// Rentals and charters can repeat, but not the same one twice.
	const day = input.transactionDate.toISOString().slice(0, 10);
	if (
		others.some(
			(o) =>
				o.dealType === input.dealType &&
				Number(o.value) === input.value &&
				o.transactionDate.toISOString().slice(0, 10) === day,
		)
	) {
		throw new AppError("This transaction has already been reported for this listing.", 409);
	}
};

export const submitClaim = async (r: Requester, input: ClaimInput) => {
	if (isPlatformStaff(r.role)) throw new AppError("Deals are reported by the company that handled the enquiry.", 403);
	const lead = await prisma.lead.findUnique({
		where: { id: input.leadId },
		select: {
			id: true,
			companyId: true,
			listingId: true,
			assignedToId: true,
			isDuplicate: true,
			duplicateOfId: true,
			createdAt: true,
		},
	});
	if (!lead) throw new AppError("Enquiry not found", 404);
	if (lead.companyId !== r.companyId) throw new AppError("You can only report deals for your company's enquiries", 403);
	if (lead.assignedToId !== r.userId && !(await canManageCompanyLeads(r))) {
		throw new AppError("Only the agent handling this enquiry (or the company owner) can report its deal", 403);
	}
	if (lead.isDuplicate) {
		throw new AppError("This enquiry is a repeat of an earlier one; report the deal on the original enquiry.", 400);
	}
	if (input.transactionDate.getTime() < lead.createdAt.getTime() - DAY_MS) {
		throw new AppError("The deal date is before the customer's enquiry on My Dubai Broker.", 400);
	}
	if (
		await prisma.dealClaim.findUnique({
			where: { leadId: lead.id },
			select: { id: true },
		})
	) {
		throw new AppError("A deal has already been reported for this enquiry.", 409);
	}
	await assertNotDuplicate(input, lead.listingId);

	// The agent credited is the one handling the enquiry (the owner may file it for them).
	const agentId = lead.assignedToId ?? r.userId;
	const claim = await withAttachedUploads(
		r.userId,
		input.evidence.map((e) => e.uploadId),
		async (tx, keys) => {
			const uploads = await tx.upload.findMany({
				where: { key: { in: keys } },
				select: { key: true, contentType: true, size: true },
			});
			const byKey = new Map(uploads.map((u) => [u.key, u]));
			const evidence: EvidenceFile[] = keys.map((key, i) => ({
				key,
				name: input.evidence[i]?.name.slice(0, 200) ?? "Document",
				contentType: byKey.get(key)?.contentType ?? "application/octet-stream",
				size: byKey.get(key)?.size ?? 0,
			}));
			const created = await tx.dealClaim.create({
				data: {
					leadId: lead.id,
					listingId: lead.listingId,
					companyId: lead.companyId,
					agentId,
					submittedById: r.userId,
					dealType: input.dealType,
					value: new Prisma.Decimal(input.value),
					currency: input.currency,
					transactionDate: input.transactionDate,
					notes: input.notes?.trim() || null,
					evidence: evidence as unknown as Prisma.InputJsonValue,
				},
				include: claimInclude,
			});
			await tx.auditLog.create({
				data: {
					actorId: r.userId,
					companyId: lead.companyId,
					action: "deal.submitted",
					entityType: "deal",
					entityId: created.id,
					newValue: {
						leadId: lead.id,
						listingId: lead.listingId,
						dealType: input.dealType,
						value: input.value,
						currency: input.currency,
						transactionDate: input.transactionDate.toISOString().slice(0, 10),
						evidenceFiles: evidence.length,
					},
				},
			});
			return created;
		},
	);

	await notify({
		userIds: await staffFor(claim.company.assignedReviewerId),
		type: "deal_submitted",
		title: "Closed deal to verify",
		body: `${claim.company.name} reported a ${claim.dealType.toLowerCase()} of ${claim.currency} ${Number(claim.value).toLocaleString("en-US")} for "${claim.listing.title}".`,
		actionUrl: `/admin/deals?deal=${claim.id}`,
		priority: "HIGH",
		dedupeKey: `deal:${claim.id}:review`,
	});
	return mapClaim(claim);
};

/** Answers a "more information required" request: updated details and/or extra evidence. */
export const updateClaim = async (id: string, r: Requester, input: Omit<ClaimInput, "leadId">) => {
	const claim = await loadClaim(id);
	await assertClaimAccess(claim, r);
	if (isPlatformStaff(r.role)) throw new AppError("Only the company can update its claim.", 403);
	if (claim.status !== "MORE_INFO_REQUIRED") {
		throw new AppError("This claim can only be changed when the platform asks for more information.", 400);
	}
	await assertNotDuplicate(input, claim.listingId, claim.id);

	const previous = (claim.evidence as EvidenceFile[] | null) ?? [];
	const updated = await withAttachedUploads(
		r.userId,
		input.evidence.map((e) => e.uploadId),
		async (tx, keys) => {
			const uploads = await tx.upload.findMany({
				where: { key: { in: keys } },
				select: { key: true, contentType: true, size: true },
			});
			const byKey = new Map(uploads.map((u) => [u.key, u]));
			const added: EvidenceFile[] = keys.map((key, i) => ({
				key,
				name: input.evidence[i]?.name.slice(0, 200) ?? "Document",
				contentType: byKey.get(key)?.contentType ?? "application/octet-stream",
				size: byKey.get(key)?.size ?? 0,
			}));
			const evidence = [...previous, ...added];
			if (evidence.length > 15) throw new AppError("A claim can have at most 15 evidence files.", 400);
			const row = await tx.dealClaim.update({
				where: { id },
				data: {
					dealType: input.dealType,
					value: new Prisma.Decimal(input.value),
					currency: input.currency,
					transactionDate: input.transactionDate,
					notes: input.notes?.trim() || null,
					evidence: evidence as unknown as Prisma.InputJsonValue,
					status: "SUBMITTED",
				},
				include: claimInclude,
			});
			await tx.auditLog.create({
				data: {
					actorId: r.userId,
					companyId: claim.companyId,
					action: "deal.resubmitted",
					entityType: "deal",
					entityId: id,
					previousValue: {
						dealType: claim.dealType,
						value: Number(claim.value),
						currency: claim.currency,
						transactionDate: claim.transactionDate.toISOString().slice(0, 10),
						evidenceFiles: previous.length,
					},
					newValue: {
						dealType: input.dealType,
						value: input.value,
						currency: input.currency,
						transactionDate: input.transactionDate.toISOString().slice(0, 10),
						evidenceFiles: evidence.length,
					},
				},
			});
			return row;
		},
	);

	await resolveNotifications(`deal:${id}:moreinfo`);
	await notify({
		userIds: await staffFor(updated.company.assignedReviewerId),
		type: "deal_resubmitted",
		title: "Closed deal updated",
		body: `${updated.company.name} sent more information for the deal on "${updated.listing.title}".`,
		actionUrl: `/admin/deals?deal=${id}`,
		priority: "HIGH",
		dedupeKey: `deal:${id}:review`,
	});
	return mapClaim(updated);
};

// ─── Read ────────────────────────────────────────────────────

export const getClaim = async (id: string, r: Requester) => {
	const claim = await loadClaim(id);
	await assertClaimAccess(claim, r);
	return mapClaim(claim);
};

/** The company's claims (agents see only their own). */
export const listCompanyClaims = async (r: Requester) => {
	if (!r.companyId) return [];
	const all = await canManageCompanyLeads(r);
	const claims = await prisma.dealClaim.findMany({
		where: {
			companyId: r.companyId,
			...(all ? {} : { OR: [{ agentId: r.userId }, { submittedById: r.userId }] }),
		},
		include: claimInclude,
		orderBy: { createdAt: "desc" },
		take: 200,
	});
	return claims.map(mapClaim);
};

export type AdminClaimQuery = {
	status?: DealClaimStatus;
	companyId?: string;
	category?: CompanyCategory;
	search?: string;
	page?: number;
	limit?: number;
	assignedTo?: string;
};

export const listClaimsForReview = async (q: AdminClaimQuery) => {
	const page = Math.max(1, q.page ?? 1);
	const limit = Math.min(100, Math.max(1, q.limit ?? 25));
	const where: Prisma.DealClaimWhereInput = {
		...(q.status ? { status: q.status } : {}),
		...(q.companyId ? { companyId: q.companyId } : {}),
		...(q.category ? { listing: { category: q.category } } : {}),
		...(q.assignedTo ? { company: { assignedReviewerId: q.assignedTo } } : {}),
		...(q.search
			? {
					OR: [
						{ listing: { title: { contains: q.search, mode: "insensitive" } } },
						{
							listing: {
								publicRef: { contains: q.search, mode: "insensitive" },
							},
						},
						{ company: { name: { contains: q.search, mode: "insensitive" } } },
						{ agent: { name: { contains: q.search, mode: "insensitive" } } },
						{ leadId: q.search },
					],
				}
			: {}),
	};
	const [rows, total, byStatus] = await Promise.all([
		prisma.dealClaim.findMany({
			where,
			include: claimInclude,
			orderBy: {
				createdAt: q.status === "APPROVED" || q.status === "REJECTED" ? "desc" : "asc",
			},
			skip: (page - 1) * limit,
			take: limit,
		}),
		prisma.dealClaim.count({ where }),
		prisma.dealClaim.groupBy({
			by: ["status"],
			where: q.assignedTo ? { company: { assignedReviewerId: q.assignedTo } } : {},
			_count: { _all: true },
		}),
	]);
	return {
		claims: rows.map(mapClaim),
		summary: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
		pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
	};
};

/** A short-lived link to one evidence file; every opening is logged. */
export const evidenceLink = async (id: string, index: number, r: Requester) => {
	const claim = await loadClaim(id);
	await assertClaimAccess(claim, r);
	const file = ((claim.evidence as EvidenceFile[] | null) ?? [])[index];
	if (!file) throw new AppError("File not found", 404);
	await prisma.fileAccessLog.create({
		data: {
			actorId: r.userId,
			fileUrl: file.key,
			action: "view",
			entityType: "deal_evidence",
			entityId: id,
		},
	});
	return {
		url: await createPresignedGetUrl(file.key),
		name: file.name,
		contentType: file.contentType,
	};
};

// ─── Decision (platform) ─────────────────────────────────────

export const decideClaim = async (
	id: string,
	r: Requester,
	decision: "APPROVED" | "REJECTED" | "MORE_INFO_REQUIRED",
	reason?: string,
) => {
	if (!isPlatformStaff(r.role)) throw new AppError("Only the platform can verify deals.", 403);
	const claim = await loadClaim(id);
	await assertClaimAccess(claim, r);
	if (claim.status === "APPROVED" || claim.status === "REJECTED") {
		throw new AppError("This claim has already been decided.", 400);
	}
	if (decision !== "APPROVED" && !reason?.trim()) {
		throw new AppError("Give the company a reason.", 400);
	}
	// The enquiry must still be a genuine My Dubai Broker enquiry for this listing and company.
	const lead = await prisma.lead.findUnique({
		where: { id: claim.leadId },
		select: { companyId: true, listingId: true, isDuplicate: true },
	});
	if (
		decision === "APPROVED" &&
		(!lead || lead.companyId !== claim.companyId || lead.listingId !== claim.listingId || lead.isDuplicate)
	) {
		throw new AppError(
			"This claim is not linked to a valid My Dubai Broker enquiry for this listing, so it cannot be approved.",
			400,
		);
	}
	if (decision === "APPROVED")
		await assertNotDuplicate(
			{
				dealType: claim.dealType,
				value: Number(claim.value),
				transactionDate: claim.transactionDate,
			},
			claim.listingId,
			claim.id,
		);

	const updated = await prisma.$transaction(async (tx) => {
		const row = await tx.dealClaim.update({
			where: { id },
			data: {
				status: decision,
				reviewerId: r.userId,
				reviewedAt: new Date(),
				decisionReason: reason?.trim() || null,
			},
			include: claimInclude,
		});
		await tx.auditLog.create({
			data: {
				actorId: r.userId,
				companyId: claim.companyId,
				action: `deal.${decision.toLowerCase()}`,
				entityType: "deal",
				entityId: id,
				previousValue: { status: claim.status },
				newValue: { status: decision, requestedBy: claim.submittedById },
				reason: reason?.trim() || null,
			},
		});
		return row;
	});

	await resolveNotifications(`deal:${id}:review`);
	const label =
		decision === "APPROVED" ? "verified" : decision === "REJECTED" ? "not verified" : "needs more information";
	await notify({
		userIds: [claim.submittedById, claim.agentId],
		type: `deal_${decision.toLowerCase()}`,
		title:
			decision === "APPROVED"
				? "Deal verified"
				: decision === "REJECTED"
					? "Deal not verified"
					: "More information needed for your deal",
		body: `Your ${claim.dealType.toLowerCase()} on "${claim.listing.title}" ${label}.${reason?.trim() ? ` ${reason.trim()}` : ""}`,
		actionUrl: `/dashboard/leads?lead=${claim.leadId}`,
		priority: decision === "MORE_INFO_REQUIRED" ? "HIGH" : "MEDIUM",
		dedupeKey: decision === "MORE_INFO_REQUIRED" ? `deal:${id}:moreinfo` : undefined,
	});
	return mapClaim(updated);
};

/** Verified totals for a company or agent: approved claims only, sales and rentals kept apart. */
export const verifiedTotals = async (where: Prisma.DealClaimWhereInput) => {
	const rows = await prisma.dealClaim.groupBy({
		by: ["dealType", "currency"],
		where: { ...where, status: "APPROVED" },
		_count: { _all: true },
		_sum: { value: true },
	});
	return rows.map((r) => ({
		dealType: r.dealType,
		currency: r.currency,
		count: r._count._all,
		value: Number(r._sum.value ?? 0),
	}));
};
