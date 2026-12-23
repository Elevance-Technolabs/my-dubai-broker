import type { ApprovalStatus } from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";
import { activeSuperAdminIds, reviewRecipientIds } from "../users/users.repository.js";

export type ReviewKind = "submitted" | "resubmitted" | "changes" | "republish" | "relist";

const REVIEW_MESSAGES: Record<
	ReviewKind,
	{
		type: string;
		title: string;
		body: (title: string, from: string, company: string) => string;
	}
> = {
	submitted: {
		type: "listing_submitted",
		title: "New listing to review",
		body: (t, from) => `"${t}" was submitted${from} and is waiting for review.`,
	},
	resubmitted: {
		type: "listing_resubmitted",
		title: "Listing updated and resubmitted",
		body: (t, from) => `"${t}" was updated${from} after your change request. Please review it again.`,
	},
	changes: {
		type: "listing_changes_submitted",
		title: "Changes to a live listing",
		body: (t, from) =>
			`"${t}" was edited${from}. Please review the changes; the current version stays as it is until you approve them.`,
	},
	republish: {
		type: "listing_republish_requested",
		title: "Listing to publish again",
		body: (t, _from, company) => `${company} asks to publish "${t}" again after unpublishing it. Please review it.`,
	},
	relist: {
		type: "listing_relist_requested",
		title: "Sold-out listing to relist",
		body: (t, _from, company) => `${company} asks to list "${t}" again after it was sold out. Please review it.`,
	},
};

/**
 * Tells platform staff a listing needs review: the assigned reviewer if there
 * is one, otherwise every active super admin and reviewer.
 */
export const notifyReviewers = async (
	listing: {
		id: string;
		title: string;
		assignedReviewerId: string | null;
		companyId: string;
	},
	kind: ReviewKind,
	submittedById: string,
) => {
	const company = await prisma.company.findUnique({
		where: { id: listing.companyId },
		select: { name: true },
	});
	const recipients = (await reviewRecipientIds(listing.assignedReviewerId)).filter((id) => id !== submittedById);
	if (recipients.length === 0) return;

	const msg = REVIEW_MESSAGES[kind];
	const from = company?.name ? ` by ${company.name}` : "";
	await prisma.notification.createMany({
		data: recipients.map((userId) => ({
			userId,
			priority: "MEDIUM" as const,
			type: msg.type,
			title: msg.title,
			body: msg.body(listing.title, from, company?.name ?? "The company"),
			actionUrl: `/admin/listing-approvals?listing=${listing.id}`,
			// Closed by the alert check once the listing leaves the review queue.
			dedupeKey: `listing:${listing.id}:review`,
			lastTriggeredAt: new Date(),
		})),
	});
};

/** Tells every active super admin about a change to a listing's status. */
export const notifySuperAdmins = async (
	listing: { id: string; title: string; companyId: string },
	type: string,
	title: string,
	body: (companyName: string) => string,
) => {
	const [company, admins] = await Promise.all([
		prisma.company.findUnique({
			where: { id: listing.companyId },
			select: { name: true },
		}),
		activeSuperAdminIds(),
	]);
	if (admins.length === 0) return;
	await prisma.notification.createMany({
		data: admins.map((userId) => ({
			userId,
			priority: "LOW" as const,
			type,
			title,
			body: body(company?.name ?? "The company"),
			actionUrl: `/admin/listings?listing=${listing.id}`,
		})),
	});
};

/** Tells the listing's creator about a reviewer decision on their changes. */
export const notifyCreator = async (
	listing: { id: string; creatorId: string },
	type: string,
	title: string,
	body: string,
	priority: "LOW" | "MEDIUM" | "HIGH" = "LOW",
) => {
	await prisma.notification.create({
		data: {
			userId: listing.creatorId,
			priority,
			type,
			title,
			body,
			actionUrl: `/listings/${listing.id}`,
		},
	});
};

/** Tells the listing's creator about the reviewer's decision on the listing itself. */
export const notifyApprovalDecision = async (
	listing: { id: string; title: string; creatorId: string },
	status: ApprovalStatus,
	reason?: string,
) => {
	switch (status) {
		case "APPROVED":
			return notifyCreator(
				listing,
				"listing_approved",
				"Listing Approved",
				`Your listing "${listing.title}" is now live.`,
			);
		case "CHANGES_REQUIRED":
			return notifyCreator(
				listing,
				"listing_changes_required",
				"Changes Required",
				reason ?? "Please review and update your listing.",
				"MEDIUM",
			);
		case "REJECTED":
			return notifyCreator(
				listing,
				"listing_rejected",
				"Listing Rejected",
				reason ?? "Your listing was not approved.",
				"HIGH",
			);
		default:
			return undefined;
	}
};
