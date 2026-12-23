import { ApprovalStatus, CompanyStatus } from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";

// ─── Platform Stats (for Admin Overview) ─────────────────────

/** Platform-wide counts; for a reviewer (assignedTo) only what is assigned to them. */
export const getPlatformStats = async (assignedTo?: string) => {
	const mine = assignedTo ? { assignedReviewerId: assignedTo } : {};
	const [totalCompanies, pendingCompanies, totalListings, liveListings, pendingListings, totalLeads, unresolvedLeads] =
		await Promise.all([
			prisma.company.count({ where: mine }),
			prisma.company.count({
				where: {
					...mine,
					status: {
						in: [CompanyStatus.SUBMITTED, CompanyStatus.PENDING_REVIEW],
					},
				},
			}),
			prisma.listing.count({
				where: { ...mine, publicationStatus: { not: "DELETED" } },
			}),
			prisma.listing.count({ where: { ...mine, publicationStatus: "LIVE" } }),
			// Same rule as the Listing Approvals queue, so the card and the list agree:
			// new submissions plus edits to live listings waiting for review.
			prisma.listing.count({
				where: {
					...mine,
					publicationStatus: { not: "DELETED" },
					OR: [
						{
							approvalStatus: {
								in: [ApprovalStatus.SUBMITTED, ApprovalStatus.PENDING_REVIEW],
							},
						},
						{ pendingChangesAt: { not: null } },
					],
				},
			}),
			prisma.lead.count({ where: assignedTo ? { listing: mine } : {} }),
			prisma.lead.count({
				where: {
					...(assignedTo ? { listing: mine } : {}),
					stage: { notIn: ["WON", "LOST"] },
					firstRespondedAt: null,
				},
			}),
		]);

	return {
		companies: { total: totalCompanies, pendingReview: pendingCompanies },
		listings: {
			total: totalListings,
			live: liveListings,
			pendingReview: pendingListings,
		},
		leads: { total: totalLeads, unresolved: unresolvedLeads },
	};
};

// The Audit Log lives in admin.audit.ts.
