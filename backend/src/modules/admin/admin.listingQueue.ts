import { ApprovalStatus, type CompanyCategory, type Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";
import { type Page, pageInfo, skipOf } from "../../utils/pagination.js";

// ─── Listing Approval Queue ───────────────────────────────────

export const getListingApprovalQueue = async (
	page: Page,
	filters: {
		assignedTo?: string;
		approvalStatus?: ApprovalStatus;
		category?: CompanyCategory;
		companyId?: string;
		search?: string;
	} = {},
) => {
	const where: Prisma.ListingWhereInput = {
		...(filters.assignedTo ? { assignedReviewerId: filters.assignedTo } : {}),
		// Default to submissions awaiting review
		...(filters.approvalStatus
			? { approvalStatus: filters.approvalStatus }
			: {
					approvalStatus: {
						in: [ApprovalStatus.SUBMITTED, ApprovalStatus.PENDING_REVIEW],
					},
				}),
		...(filters.category ? { category: filters.category } : {}),
		...(filters.companyId ? { companyId: filters.companyId } : {}),
		...(filters.search
			? {
					OR: [
						{ title: { contains: filters.search, mode: "insensitive" } },
						{ publicRef: { contains: filters.search, mode: "insensitive" } },
					],
				}
			: {}),
	};

	const [listings, total] = await Promise.all([
		prisma.listing.findMany({
			where,
			orderBy: { submittedAt: "asc" }, // oldest submission first
			skip: skipOf(page),
			take: page.limit,
			include: {
				company: { select: { id: true, name: true } },
				creator: { select: { id: true, name: true, email: true } },
				approvalReviews: {
					orderBy: { createdAt: "desc" },
					take: 1,
				},
			},
		}),
		prisma.listing.count({ where }),
	]);

	return {
		listings,
		pagination: pageInfo(total, page),
	};
};
