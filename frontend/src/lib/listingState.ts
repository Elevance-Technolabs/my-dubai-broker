import type { ListingRecord } from "@/types/listingRecord";

export const LISTING_STATE_LABELS = {
  DRAFT: "Draft",
  PENDING: "Pending review",
  CHANGES_REQUIRED: "Changes required",
  LIVE: "Live",
  UNPUBLISHED: "Unpublished",
  SOLD_OUT: "Sold out",
  REJECTED: "Rejected",
  DELETED: "Deleted",
};

/** Review and website status of a listing as one state. */
export type ListingState = keyof typeof LISTING_STATE_LABELS;

/** What a list can be narrowed to; ACTIVE is everything that is not deleted. */
export type ListingStateFilter = ListingState | "ACTIVE";

export const listingStateOf = ({ approvalStatus, publicationStatus }: ListingRecord): ListingState => {
  if (publicationStatus === "DELETED") return "DELETED";
  switch (approvalStatus) {
    case "SUBMITTED":
    case "PENDING_REVIEW":
      return "PENDING";
    case "APPROVED":
      return publicationStatus === "SOLD_OUT" || publicationStatus === "LIVE" ? publicationStatus : "UNPUBLISHED";
    case "CHANGES_REQUIRED":
    case "REJECTED":
      return approvalStatus;
    default:
      return "DRAFT";
  }
};
