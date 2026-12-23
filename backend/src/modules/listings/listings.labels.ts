import type {
	ApprovalStatus,
	CompanyCategory,
	OfferingType,
	PublicationStatus,
} from "../../../generated/prisma/client.js";

/** What people read instead of the stored values. */

export const CATEGORY_LABELS: Record<CompanyCategory, string> = {
	REAL_ESTATE: "Real Estate",
	CARS: "Cars",
	YACHTS: "Yachts",
	PRIVATE_AVIATION: "Private Aviation",
	COLLECTIBLES: "Collectibles",
};

export const OFFERING_LABELS: Record<OfferingType, string> = {
	SALE: "For Sale",
	LONG_TERM_RENT: "Long-Term Rent",
	SHORT_TERM_RENT: "Short-Term Rent",
	OFF_PLAN: "Off-Plan",
	CHARTER: "Charter",
	PRICE_ON_REQUEST: "Price on Request",
};

export const APPROVAL_LABELS: Record<ApprovalStatus, string> = {
	DRAFT: "Draft",
	SUBMITTED: "Pending review",
	PENDING_REVIEW: "In review",
	CHANGES_REQUIRED: "Changes Required",
	APPROVED: "Approved",
	REJECTED: "Rejected",
};

export const PUBLICATION_LABELS: Record<PublicationStatus, string> = {
	UNPUBLISHED: "Unpublished",
	SCHEDULED: "Scheduled",
	LIVE: "Live",
	PAUSED: "Paused",
	EXPIRED: "Expired",
	DELETED: "Deleted",
	SOLD_OUT: "Sold out",
};
