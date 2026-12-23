import { ApprovalStatus, CompanyCategory, PublicationStatus } from "../../../generated/prisma/client.js";
import { logFailure } from "../../lib/logger.js";
import { isPlatformStaff } from "../../middleware/permissions.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { Requester } from "../../utils/request.js";
import { mapToListing } from "./listings.mapper.js";
import { notifyReviewers, notifySuperAdmins, type ReviewKind } from "./listings.notifications.js";
import { permitForApproval } from "./listings.permits.js";
import { assertListingAccess, assertNotDeleted, listingIncludes, loadForCompanyAction } from "./listings.shared.js";

const recordPublicationChange = async (
	listing: {
		id: string;
		companyId: string;
		publicationStatus: PublicationStatus;
	},
	to: PublicationStatus,
	actorId: string,
	reason: string,
	action: string,
) => {
	await prisma.$transaction([
		prisma.listing.update({
			where: { id: listing.id },
			data: { publicationStatus: to },
		}),
		prisma.statusHistory.create({
			data: {
				entityType: "listing",
				entityId: listing.id,
				listingId: listing.id,
				fromStatus: listing.publicationStatus,
				toStatus: to,
				actorId,
				reason,
			},
		}),
		prisma.auditLog.create({
			data: {
				actorId,
				companyId: listing.companyId,
				action,
				entityType: "listing",
				entityId: listing.id,
				previousValue: { publicationStatus: listing.publicationStatus },
				newValue: { publicationStatus: to },
				reason,
			},
		}),
	]);
};

/** Takes a live listing off the website. It can be published again (after review). */
export const unpublishListing = async (listingId: string, requester: Requester, reason?: string) => {
	const listing = await loadForCompanyAction(listingId, requester, "unpublish");
	if (listing.approvalStatus !== ApprovalStatus.APPROVED || !["LIVE", "PAUSED"].includes(listing.publicationStatus)) {
		throw new AppError("Only a live listing can be unpublished.", 400);
	}
	const note = reason?.trim();
	await recordPublicationChange(
		listing,
		PublicationStatus.UNPUBLISHED,
		requester.userId,
		note ? `Unpublished: ${note}` : "Unpublished by the company",
		"listing.unpublished",
	);
	await notifySuperAdmins(
		listing,
		"listing_unpublished",
		"Listing unpublished",
		(c) => `${c} unpublished "${listing.title}". It is no longer on the website.${note ? ` Reason: ${note}` : ""}`,
	).catch(logFailure("Unpublish notification failed"));
};

/** Marks a listing as sold out; it leaves the website. It can be relisted (after review). */
export const markListingSoldOut = async (listingId: string, requester: Requester, reason?: string) => {
	const listing = await loadForCompanyAction(listingId, requester, "update");
	if (
		listing.approvalStatus !== ApprovalStatus.APPROVED ||
		!["LIVE", "PAUSED", "UNPUBLISHED"].includes(listing.publicationStatus)
	) {
		throw new AppError("Only an approved listing can be marked as sold out.", 400);
	}
	const note = reason?.trim();
	await recordPublicationChange(
		listing,
		PublicationStatus.SOLD_OUT,
		requester.userId,
		note ? `Marked as sold out: ${note}` : "Marked as sold out",
		"listing.sold_out",
	);
	await notifySuperAdmins(
		listing,
		"listing_sold_out",
		"Listing sold out",
		(c) => `${c} marked "${listing.title}" as sold out. It is no longer on the website.${note ? ` Note: ${note}` : ""}`,
	).catch(logFailure("Sold-out notification failed"));
};

/**
 * Asks to put an unpublished or sold-out listing back on the website. It goes
 * to review first and only goes live once a reviewer approves it.
 */
export const requestRepublish = async (listingId: string, requester: Requester) => {
	const listing = await loadForCompanyAction(listingId, requester, "publish");
	if (
		listing.approvalStatus !== ApprovalStatus.APPROVED ||
		!["UNPUBLISHED", "SOLD_OUT", "PAUSED"].includes(listing.publicationStatus)
	) {
		throw new AppError("Only an unpublished or sold-out listing can be published again.", 400);
	}
	if (listing.category === CompanyCategory.REAL_ESTATE) await permitForApproval(prisma, listingId);
	const kind: ReviewKind = listing.publicationStatus === PublicationStatus.SOLD_OUT ? "relist" : "republish";
	await prisma.$transaction([
		prisma.listing.update({
			where: { id: listingId },
			data: {
				approvalStatus: ApprovalStatus.SUBMITTED,
				submittedAt: new Date(),
			},
		}),
		prisma.statusHistory.create({
			data: {
				entityType: "listing",
				entityId: listingId,
				listingId,
				fromStatus: ApprovalStatus.APPROVED,
				toStatus: ApprovalStatus.SUBMITTED,
				actorId: requester.userId,
				reason: kind === "relist" ? "Asked to relist after sold out" : "Asked to publish again",
			},
		}),
	]);
	await notifyReviewers(listing, kind, requester.userId).catch(logFailure("Republish notification failed"));
	const updated = await prisma.listing.findUniqueOrThrow({
		where: { id: listingId },
		include: listingIncludes,
	});
	return mapToListing(updated);
};

export const submitListing = async (listingId: string, requester: Requester) => {
	const actorId = requester.userId;
	const listing = await prisma.listing.findUnique({ where: { id: listingId } });
	if (!listing) throw new AppError("Listing not found", 404);
	assertListingAccess(listing.companyId, requester, "submit");
	assertNotDeleted(listing);

	if (listing.approvalStatus !== ApprovalStatus.DRAFT && listing.approvalStatus !== ApprovalStatus.CHANGES_REQUIRED) {
		throw new AppError(`Cannot submit a listing with status: ${listing.approvalStatus}`, 400);
	}
	if (listing.category === CompanyCategory.REAL_ESTATE) await permitForApproval(prisma, listingId);

	const updated = await prisma.$transaction(async (tx) => {
		const updatedListing = await tx.listing.update({
			where: { id: listingId },
			data: {
				approvalStatus: ApprovalStatus.SUBMITTED,
				submittedAt: new Date(),
			},
			include: listingIncludes,
		});

		await tx.statusHistory.create({
			data: {
				entityType: "listing",
				entityId: listingId,
				listingId,
				fromStatus: listing.approvalStatus,
				toStatus: ApprovalStatus.SUBMITTED,
				actorId,
				reason:
					listing.approvalStatus === ApprovalStatus.CHANGES_REQUIRED
						? "Updated and resubmitted for review"
						: "Submitted for platform review",
			},
		});

		return updatedListing;
	});

	// A failed notification must not fail the partner's submission.
	await notifyReviewers(
		listing,
		listing.approvalStatus === ApprovalStatus.CHANGES_REQUIRED ? "resubmitted" : "submitted",
		actorId,
	).catch(logFailure(`Reviewer notification failed for listing ${listingId}`));

	return mapToListing(updated);
};

export const pauseListing = async (listingId: string, requester: Requester) => {
	const actorId = requester.userId;
	const listing = await prisma.listing.findUnique({ where: { id: listingId } });
	if (!listing) throw new AppError("Listing not found", 404);
	assertListingAccess(listing.companyId, requester, "pause");

	if (listing.publicationStatus !== PublicationStatus.LIVE) {
		throw new AppError("Only live listings can be paused", 400);
	}

	await prisma.listing.update({
		where: { id: listingId },
		data: { publicationStatus: PublicationStatus.PAUSED },
	});

	await prisma.statusHistory.create({
		data: {
			entityType: "listing",
			entityId: listingId,
			listingId,
			fromStatus: PublicationStatus.LIVE,
			toStatus: PublicationStatus.PAUSED,
			actorId,
		},
	});
};

/**
 * Deletes a listing for the company: it leaves the website, search, the
 * approval queue and every active list, but the record, its history, leads
 * and statistics are kept so it still shows in the company's history.
 */
export const deleteListing = async (listingId: string, requester: Requester, reason?: string) => {
	const actorId = requester.userId;
	const listing = await prisma.listing.findUnique({ where: { id: listingId } });
	if (!listing) throw new AppError("Listing not found", 404);
	if (isPlatformStaff(requester.role) || requester.companyId !== listing.companyId) {
		throw new AppError("You do not have permission to delete this listing", 403);
	}
	if (listing.publicationStatus === PublicationStatus.DELETED) {
		throw new AppError("This listing has already been deleted.", 400);
	}
	const note = reason?.trim() || undefined;

	await prisma.$transaction(async (tx) => {
		await tx.listing.update({
			where: { id: listingId },
			data: {
				publicationStatus: PublicationStatus.DELETED,
				deletedAt: new Date(),
				deletedById: actorId,
			},
		});
		await tx.statusHistory.create({
			data: {
				entityType: "listing",
				entityId: listingId,
				listingId,
				fromStatus: listing.publicationStatus,
				toStatus: PublicationStatus.DELETED,
				actorId,
				reason: note ? `Listing deleted: ${note}` : "Listing deleted",
			},
		});
		await tx.auditLog.create({
			data: {
				actorId,
				companyId: listing.companyId,
				action: "listing.deleted",
				entityType: "listing",
				entityId: listingId,
				previousValue: {
					publicationStatus: listing.publicationStatus,
					approvalStatus: listing.approvalStatus,
				},
				newValue: { publicationStatus: PublicationStatus.DELETED },
				reason: note,
			},
		});
	});
};
