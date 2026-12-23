import {
	type CompanyCategory,
	CompanyStatus,
	type DocumentStatus,
	type Prisma,
	UserRole,
} from "../../../generated/prisma/client.js";
import { logFailure } from "../../lib/logger.js";
import type { Priority } from "../../lib/notify.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { type Page, pageInfo, skipOf } from "../../utils/pagination.js";
import { HOUR_MS } from "../../utils/time.js";
import { effectiveDocumentStatus } from "../companies/companies.documents.js";

// ─── Company Queue ────────────────────────────────────────────

/** A company application waiting longer than this is flagged as overdue. */
export const COMPANY_REVIEW_OVERDUE_HOURS = 48;
const COMPANY_AWAITING: CompanyStatus[] = [CompanyStatus.SUBMITTED, CompanyStatus.PENDING_REVIEW];

export const getCompanyQueue = async (
	page: Page,
	filters: {
		/** Platform reviewer: only companies assigned to them. */
		assignedTo?: string;
		/** A company status, or AWAITING = submitted or in review (the Overview "Pending review" card). */
		status?: CompanyStatus | "AWAITING";
		reviewerId?: string;
		search?: string;
		category?: CompanyCategory;
		dateFrom?: Date;
		dateTo?: Date;
		sort?: string;
	} = {},
) => {
	const where: Prisma.CompanyWhereInput = {
		...(filters.status === "AWAITING"
			? { status: { in: COMPANY_AWAITING } }
			: filters.status
				? { status: filters.status }
				: {}),
		...(filters.category ? { category: filters.category } : {}),
		...(filters.assignedTo
			? { assignedReviewerId: filters.assignedTo }
			: filters.reviewerId === "unassigned"
				? { assignedReviewerId: null }
				: filters.reviewerId
					? { assignedReviewerId: filters.reviewerId }
					: {}),
		...(filters.dateFrom || filters.dateTo
			? {
					createdAt: {
						...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
						...(filters.dateTo ? { lte: filters.dateTo } : {}),
					},
				}
			: {}),
		...(filters.search
			? {
					OR: [
						{ name: { contains: filters.search, mode: "insensitive" } },
						{ contactEmail: { contains: filters.search, mode: "insensitive" } },
						{
							users: {
								some: {
									email: { contains: filters.search, mode: "insensitive" },
								},
							},
						},
					],
				}
			: {}),
	};

	const orderBy: Prisma.CompanyOrderByWithRelationInput =
		filters.sort === "newest"
			? { createdAt: "desc" }
			: filters.sort === "name"
				? { name: "asc" }
				: { createdAt: "asc" }; // oldest first — overdue at top

	const [companies, total, overdueCount] = await Promise.all([
		prisma.company.findMany({
			where,
			orderBy,
			skip: skipOf(page),
			take: page.limit,
			include: {
				users: {
					where: { role: "company_owner" },
					select: { id: true, email: true, name: true, phone: true },
				},
				documents: {
					orderBy: { documentType: "asc" },
				},
				assignedReviewer: { select: { id: true, name: true } },
				_count: {
					select: { listings: true },
				},
			},
		}),
		prisma.company.count({ where }),
		prisma.company.count({
			where: {
				AND: [
					where,
					{
						status: { in: COMPANY_AWAITING },
						createdAt: {
							lte: new Date(Date.now() - COMPANY_REVIEW_OVERDUE_HOURS * HOUR_MS),
						},
					},
				],
			},
		}),
	]);

	const now = Date.now();
	return {
		companies: companies.map((c) => {
			const waitingSince = c.onboardingCompletedAt ?? c.createdAt;
			const ageHours = Math.floor((now - waitingSince.getTime()) / HOUR_MS);
			return {
				...c,
				documents: c.documents.map((d) => ({
					...d,
					storedStatus: d.status,
					status: effectiveDocumentStatus(d),
				})),
				ageHours,
				overdue: COMPANY_AWAITING.includes(c.status) && ageHours > COMPANY_REVIEW_OVERDUE_HOURS,
			};
		}),
		summary: { overdue: overdueCount },
		pagination: pageInfo(total, page),
	};
};

export const getCompanyById = async (id: string) => {
	const company = await prisma.company.findUnique({
		where: { id },
		include: {
			users: {
				select: {
					id: true,
					name: true,
					email: true,
					role: true,
					phone: true,
					createdAt: true,
					banned: true,
				},
			},
			documents: { orderBy: { documentType: "asc" } },
			invitations: {
				where: { acceptedAt: null, revokedAt: null },
				orderBy: { createdAt: "desc" },
			},
			statusHistory: {
				orderBy: { createdAt: "desc" },
				take: 50,
			},
			reviewNotes: {
				orderBy: { createdAt: "desc" },
				include: { author: { select: { id: true, name: true } } },
			},
			assignedReviewer: { select: { id: true, name: true } },
			_count: {
				select: {
					listings: true,
					leads: true,
				},
			},
		},
	});
	if (!company) return null;
	const actors = await prisma.user.findMany({
		where: {
			id: { in: [...new Set(company.statusHistory.map((h) => h.actorId))] },
		},
		select: { id: true, name: true },
	});
	const actorName = new Map(actors.map((a) => [a.id, a.name]));
	return {
		...company,
		documents: company.documents.map((d) => ({
			...d,
			storedStatus: d.status,
			status: effectiveDocumentStatus(d),
		})),
		statusHistory: company.statusHistory.map((h) => ({
			...h,
			actorName: actorName.get(h.actorId) ?? null,
		})),
	};
};

/** Active platform staff who can be assigned as reviewers. */
export const getReviewers = async () =>
	prisma.user.findMany({
		where: {
			role: { in: [UserRole.super_admin, UserRole.platform_reviewer] },
			banned: false,
		},
		select: { id: true, name: true, email: true, role: true },
		orderBy: { name: "asc" },
	});

const assertReviewer = async (reviewerId: string) => {
	const reviewer = await prisma.user.findUnique({
		where: { id: reviewerId },
		select: { role: true, banned: true },
	});
	if (!reviewer || reviewer.banned || !["super_admin", "platform_reviewer"].includes(reviewer.role)) {
		throw new AppError("The reviewer must be an active platform staff member", 400);
	}
};

export const setCompanyReviewer = async (companyId: string, reviewerId: string | null, actorId: string) => {
	const company = await prisma.company.findUnique({ where: { id: companyId } });
	if (!company) throw new AppError("Company not found", 404);
	if (reviewerId) await assertReviewer(reviewerId);
	const updated = await prisma.company.update({
		where: { id: companyId },
		data: { assignedReviewerId: reviewerId },
		select: {
			id: true,
			assignedReviewer: { select: { id: true, name: true } },
		},
	});
	// Tell the newly assigned reviewer (not when assigning yourself).
	if (reviewerId && reviewerId !== actorId && reviewerId !== company.assignedReviewerId) {
		await prisma.notification
			.create({
				data: {
					userId: reviewerId,
					priority: "MEDIUM",
					type: "company_assigned",
					title: "Company assigned to you",
					body: `${company.name} was assigned to you for review.`,
					actionUrl: `/admin/companies?company=${companyId}`,
				},
			})
			.catch(logFailure("Assignment notification failed"));
	}
	await prisma.auditLog.create({
		data: {
			actorId,
			companyId,
			action: "company.reviewer_assigned",
			entityType: "company",
			entityId: companyId,
			previousValue: { assignedReviewerId: company.assignedReviewerId },
			newValue: { assignedReviewerId: reviewerId },
		},
	});
	return updated;
};

export const addCompanyNote = async (companyId: string, body: string, isInternal: boolean, authorId: string) => {
	const company = await prisma.company.findUnique({
		where: { id: companyId },
		select: { id: true },
	});
	if (!company) throw new AppError("Company not found", 404);
	const note = await prisma.reviewNote.create({
		data: {
			entityType: "company",
			companyId,
			authorId,
			body: body.trim(),
			isInternal,
		},
		include: { author: { select: { id: true, name: true } } },
	});
	if (!isInternal) {
		const owner = await prisma.user.findFirst({
			where: { companyId, role: "company_owner" },
			select: { id: true },
		});
		if (owner) {
			await prisma.notification.create({
				data: {
					userId: owner.id,
					priority: "MEDIUM",
					type: "company_review_comment",
					title: "Reviewer comment",
					body: body.trim(),
					// Read-only: the message is the whole notification.
					actionUrl: null,
				},
			});
		}
	}
	return note;
};

export const updateCompanyDocument = async (
	companyId: string,
	documentId: string,
	data: {
		documentNumber?: string | null;
		issuingAuthority?: string | null;
		issueDate?: string | null;
		expiryDate?: string | null;
		status?: DocumentStatus;
		reviewNote?: string | null;
	},
	actorId: string,
) => {
	const doc = await prisma.companyDocument.findUnique({
		where: { id: documentId },
	});
	if (!doc || doc.companyId !== companyId) throw new AppError("Document not found", 404);
	const toDate = (v?: string | null) => (v === undefined ? undefined : v ? new Date(v) : null);
	const reviewed = data.status !== undefined && data.status !== doc.status;
	const updated = await prisma.companyDocument.update({
		where: { id: documentId },
		data: {
			...(data.documentNumber !== undefined ? { documentNumber: data.documentNumber || null } : {}),
			...(data.issuingAuthority !== undefined ? { issuingAuthority: data.issuingAuthority || null } : {}),
			...(data.issueDate !== undefined ? { issueDate: toDate(data.issueDate) } : {}),
			...(data.expiryDate !== undefined ? { expiryDate: toDate(data.expiryDate) } : {}),
			...(data.status !== undefined ? { status: data.status } : {}),
			...(data.reviewNote !== undefined ? { reviewNote: data.reviewNote || null } : {}),
			...(reviewed ? { reviewedAt: new Date(), reviewedById: actorId } : {}),
		},
	});
	await prisma.auditLog.create({
		data: {
			actorId,
			companyId,
			action: "company.document_updated",
			entityType: "document",
			entityId: documentId,
			previousValue: {
				status: doc.status,
				documentNumber: doc.documentNumber,
				issuingAuthority: doc.issuingAuthority,
				issueDate: doc.issueDate?.toISOString() ?? null,
				expiryDate: doc.expiryDate?.toISOString() ?? null,
			},
			newValue: {
				status: updated.status,
				documentNumber: updated.documentNumber,
				issuingAuthority: updated.issuingAuthority,
				issueDate: updated.issueDate?.toISOString() ?? null,
				expiryDate: updated.expiryDate?.toISOString() ?? null,
			},
			reason: data.reviewNote ?? undefined,
		},
	});
	if (reviewed) {
		await prisma.statusHistory.create({
			data: {
				entityType: "document",
				entityId: documentId,
				companyId,
				fromStatus: doc.status,
				toStatus: updated.status,
				actorId,
				reason: data.reviewNote ?? `Document: ${doc.documentType.replace(/_/g, " ")}`,
			},
		});
	}
	return {
		...updated,
		storedStatus: updated.status,
		status: effectiveDocumentStatus(updated),
	};
};

// ─── Company Status Decisions ─────────────────────────────────

export const updateCompanyStatus = async (
	id: string,
	status: CompanyStatus,
	actorId: string,
	options: {
		rejectionReason?: string;
		reason?: string;
		internalNote?: string;
	} = {},
) => {
	const company = await prisma.company.findUnique({ where: { id } });
	if (!company) throw new AppError("Company not found", 404);

	if (
		(status === CompanyStatus.REJECTED ||
			status === CompanyStatus.SUSPENDED ||
			status === CompanyStatus.CHANGES_REQUIRED) &&
		!options.reason &&
		!options.rejectionReason
	) {
		throw new AppError(`A reason is required when setting status to ${status}`, 400);
	}

	const previousStatus = company.status;

	const updated = await prisma.$transaction(async (tx) => {
		const updated = await tx.company.update({
			where: { id },
			data: {
				status,
				// Shown to the partner on their status screen.
				rejectionReason:
					status === CompanyStatus.REJECTED ||
					status === CompanyStatus.CHANGES_REQUIRED ||
					status === CompanyStatus.SUSPENDED
						? (options.rejectionReason ?? options.reason ?? null)
						: company.rejectionReason,
			},
		});

		await tx.statusHistory.create({
			data: {
				entityType: "company",
				entityId: id,
				companyId: id,
				fromStatus: previousStatus,
				toStatus: status,
				actorId,
				// Partner-visible reason only — the internal note is stored separately.
				reason: options.reason ?? options.rejectionReason,
			},
		});

		// Internal note stays with staff; the reason is the partner-visible comment.
		if (options.internalNote?.trim()) {
			await tx.reviewNote.create({
				data: {
					entityType: "company",
					companyId: id,
					authorId: actorId,
					body: options.internalNote.trim(),
					isInternal: true,
				},
			});
		}
		const partnerReason = options.rejectionReason ?? options.reason;
		if (partnerReason?.trim()) {
			await tx.reviewNote.create({
				data: {
					entityType: "company",
					companyId: id,
					authorId: actorId,
					body: partnerReason.trim(),
					isInternal: false,
				},
			});
		}

		await tx.auditLog.create({
			data: {
				actorId,
				companyId: id,
				action: `company.status.${status.toLowerCase()}`,
				entityType: "company",
				entityId: id,
				previousValue: { status: previousStatus },
				newValue: { status },
				reason: options.reason ?? options.rejectionReason,
			},
		});

		// Notify the company owner
		const owner = await tx.user.findFirst({
			where: { companyId: id, role: "company_owner" },
			select: { id: true },
		});

		if (owner) {
			const notificationConfig: Record<string, { priority: Priority; type: string; title: string; body: string }> = {
				[CompanyStatus.APPROVED]: {
					priority: "LOW",
					type: "company_approved",
					title: "Company Approved",
					body: "Your company has been approved. You can now create and submit listings.",
				},
				[CompanyStatus.CHANGES_REQUIRED]: {
					priority: "MEDIUM",
					type: "company_changes_required",
					title: "Changes Required",
					body: `Please review and update your company documents: ${options.rejectionReason ?? options.reason ?? ""}`,
				},
				[CompanyStatus.REJECTED]: {
					priority: "HIGH",
					type: "company_rejected",
					title: "Company Application Rejected",
					body: options.rejectionReason ?? options.reason ?? "Your application has been rejected.",
				},
				[CompanyStatus.SUSPENDED]: {
					priority: "HIGH",
					type: "company_suspended",
					title: "Company Suspended",
					body: options.reason ?? "Your company account has been suspended.",
				},
			};

			const cfg = notificationConfig[status];
			if (cfg) {
				await tx.notification.create({
					data: {
						userId: owner.id,
						priority: cfg.priority,
						type: cfg.type,
						title: cfg.title,
						body: cfg.body,
						actionUrl: null,
					},
				});
			}
		}

		return updated;
	});

	return updated;
};
