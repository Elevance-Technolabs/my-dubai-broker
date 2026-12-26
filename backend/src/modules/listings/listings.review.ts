import { ApprovalStatus, CompanyCategory, Prisma, PublicationStatus } from "../../../generated/prisma/client.js";
import { logFailure } from "../../lib/logger.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { DAY_MS } from "../../utils/time.js";
import { upsertCategoryDetails } from "./listings.details.js";
import { mapToListing } from "./listings.mapper.js";
import { notifyApprovalDecision, notifyCreator } from "./listings.notifications.js";
import { activatePermit, permitForApproval } from "./listings.permits.js";
import { buildListingUpdate } from "./listings.service.js";
import { assertNotDeleted, listingIncludes } from "./listings.shared.js";
import type { PendingChanges } from "./listings.types.js";

export const updateApprovalStatus = async (
	listingId: string,
	status: ApprovalStatus,
	actorId: string,
	options: {
		rejectionReason?: string;
		internalNote?: string;
		reason?: string;
	} = {},
) => {
	const listing = await prisma.listing.findUnique({ where: { id: listingId } });
	if (!listing) throw new AppError("Listing not found", 404);
	assertNotDeleted(listing);

	if (
		(status === ApprovalStatus.REJECTED || status === ApprovalStatus.CHANGES_REQUIRED) &&
		!options.reason &&
		!options.rejectionReason
	) {
		throw new AppError(`A reason is required when setting status to ${status}`, 400);
	}

	const previousStatus = listing.approvalStatus;
	const partnerReason = options.rejectionReason ?? options.reason;

	const updated = await prisma.$transaction(async (tx) => {
		// A Real Estate listing goes live only with an in-date permit; one
		// still waiting for review is approved with the listing.
		if (status === ApprovalStatus.APPROVED && listing.category === CompanyCategory.REAL_ESTATE) {
			const permit = await permitForApproval(tx, listingId);
			if (permit.status !== "ACTIVE") await activatePermit(tx, listing, permit, actorId);
		}

		// Update listing
		const updatedListing = await tx.listing.update({
			where: { id: listingId },
			data: {
				approvalStatus: status,
				adminRejectionReason:
					status === ApprovalStatus.REJECTED || status === ApprovalStatus.CHANGES_REQUIRED
						? partnerReason
						: listing.adminRejectionReason,
				reviewedAt: new Date(),
				reviewedById: actorId,
				// Auto-publish when approved by admin
				...(status === ApprovalStatus.APPROVED
					? {
							publicationStatus: PublicationStatus.LIVE,
							publishedAt: new Date(),
						}
					: {}),
			},
			include: listingIncludes,
		});

		// Record status history
		await tx.statusHistory.create({
			data: {
				entityType: "listing",
				entityId: listingId,
				listingId,
				fromStatus: previousStatus,
				toStatus: status,
				actorId,
				reason: options.reason ?? options.rejectionReason,
			},
		});

		// Write audit log for admin actions
		if (
			status === ApprovalStatus.APPROVED ||
			status === ApprovalStatus.REJECTED ||
			status === ApprovalStatus.CHANGES_REQUIRED
		) {
			// The reviewer's decision, with the internal note kept apart from
			// the reason the partner sees.
			await tx.approvalReview.create({
				data: {
					listingId,
					reviewerId: actorId,
					decision: status,
					internalNote: options.internalNote,
					partnerReason,
				},
			});
			if (options.internalNote?.trim()) {
				await tx.reviewNote.create({
					data: {
						entityType: "listing",
						listingId,
						authorId: actorId,
						body: options.internalNote.trim(),
						isInternal: true,
					},
				});
			}
			// A newly approved listing starts with confirmed availability.
			if (status === ApprovalStatus.APPROVED) {
				const now = new Date();
				await tx.availability.upsert({
					where: { listingId },
					update: {},
					create: {
						listingId,
						isAvailable: true,
						confirmedAt: now,
						nextConfirmDue: new Date(now.getTime() + 30 * DAY_MS),
					},
				});
			}

			await tx.auditLog.create({
				data: {
					actorId,
					companyId: listing.companyId,
					action: `listing.approval.${status.toLowerCase()}`,
					entityType: "listing",
					entityId: listingId,
					previousValue: { approvalStatus: previousStatus },
					newValue: { approvalStatus: status },
					reason: options.reason ?? options.rejectionReason ?? options.internalNote,
				},
			});
		}

		return updatedListing;
	});

	await notifyApprovalDecision(listing, status, partnerReason);

	return mapToListing(updated);
};

/** The platform hides a listing's agent number from the website, or allows it again; the company cannot undo it. */
export const setAgentPhoneBlocked = async (listingId: string, blocked: boolean, actorId: string) => {
	const listing = await prisma.listing.findUnique({ where: { id: listingId } });
	if (!listing) throw new AppError("Listing not found", 404);
	assertNotDeleted(listing);

	const [updated] = await prisma.$transaction([
		prisma.listing.update({
			where: { id: listingId },
			data: { primaryPhoneBlocked: blocked },
			include: listingIncludes,
		}),
		prisma.auditLog.create({
			data: {
				actorId,
				companyId: listing.companyId,
				action: blocked ? "listing.agent_phone_blocked" : "listing.agent_phone_allowed",
				entityType: "listing",
				entityId: listingId,
				previousValue: { primaryPhoneBlocked: listing.primaryPhoneBlocked },
				newValue: { primaryPhoneBlocked: blocked },
			},
		}),
	]);
	return mapToListing(updated);
};

/** A reviewer approves pending changes: they replace the live version. */
export const approvePendingChanges = async (listingId: string, actorId: string, note?: string) => {
	const listing = await prisma.listing.findUnique({ where: { id: listingId } });
	if (!listing) throw new AppError("Listing not found", 404);
	assertNotDeleted(listing);
	const pending = listing.pendingChanges as PendingChanges | null;
	if (!pending || !listing.pendingChangesAt) throw new AppError("This listing has no changes waiting for review.", 400);

	await prisma.$transaction(async (tx) => {
		const listingData = buildListingUpdate(listing.category, pending.data);
		if (pending.photoKeys?.length) listingData.photoUrls = pending.photoKeys;
		listingData.pendingChanges = Prisma.DbNull;
		listingData.pendingChangesAt = null;
		listingData.pendingChangesById = null;
		await tx.listing.update({ where: { id: listingId }, data: listingData });
		const details = pending.data?.details;
		if (details && Object.keys(details).length > 0) {
			await upsertCategoryDetails(tx, listingId, listing.category, details);
		}
		await tx.statusHistory.create({
			data: {
				entityType: "listing",
				entityId: listingId,
				listingId,
				fromStatus: "changes",
				toStatus: "APPROVED",
				actorId,
				reason: note?.trim() ? `Changes approved: ${note.trim()}` : "Changes approved and now live",
			},
		});
		await tx.auditLog.create({
			data: {
				actorId,
				companyId: listing.companyId,
				action: "listing.changes_approved",
				entityType: "listing",
				entityId: listingId,
				// Who asked for the change (the approver is the actor).
				newValue: JSON.parse(
					JSON.stringify({
						...pending,
						requestedById: listing.pendingChangesById,
					}),
				) as Prisma.InputJsonValue,
				reason: note?.trim() || undefined,
			},
		});
	});
	await notifyCreator(
		listing,
		"listing_changes_approved",
		"Changes approved",
		`Your changes to "${listing.title}" were approved${listing.publicationStatus === "LIVE" ? " and are now live" : ""}.${note?.trim() ? ` ${note.trim()}` : ""}`,
	).catch(logFailure("Changes-approved notification failed"));
};

/** A reviewer rejects pending changes: they are discarded, the live version stays. */
export const rejectPendingChanges = async (listingId: string, actorId: string, reason: string) => {
	if (!reason?.trim()) throw new AppError("A reason is required to reject changes.", 400);
	const listing = await prisma.listing.findUnique({ where: { id: listingId } });
	if (!listing) throw new AppError("Listing not found", 404);
	if (!listing.pendingChangesAt) throw new AppError("This listing has no changes waiting for review.", 400);

	await prisma.$transaction([
		prisma.listing.update({
			where: { id: listingId },
			data: {
				pendingChanges: Prisma.DbNull,
				pendingChangesAt: null,
				pendingChangesById: null,
			},
		}),
		prisma.statusHistory.create({
			data: {
				entityType: "listing",
				entityId: listingId,
				listingId,
				fromStatus: "changes",
				toStatus: "REJECTED",
				actorId,
				reason: `Changes not approved: ${reason.trim()}`,
			},
		}),
		prisma.auditLog.create({
			data: {
				actorId,
				companyId: listing.companyId,
				action: "listing.changes_rejected",
				entityType: "listing",
				entityId: listingId,
				previousValue: JSON.parse(JSON.stringify(listing.pendingChanges)) as Prisma.InputJsonValue,
				reason: reason.trim(),
			},
		}),
	]);
	await notifyCreator(
		listing,
		"listing_changes_rejected",
		"Changes not approved",
		`Your changes to "${listing.title}" were not approved, so the listing stays as it was. Reason: ${reason.trim()}`,
		"MEDIUM",
	).catch(logFailure("Changes-rejected notification failed"));
};
