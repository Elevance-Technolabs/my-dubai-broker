export type ListingDecision = "APPROVED" | "CHANGES_REQUIRED" | "REJECTED";

export const AWAITING_DECISION = ["SUBMITTED", "PENDING_REVIEW"];

export const LISTING_DECISIONS: Record<
  ListingDecision,
  {
    title: string;
    confirm: string;
    reasonRequired: boolean;
    reasonLabel: string;
    tone: "dark" | "danger" | "gold";
    success: string;
  }
> = {
  APPROVED: {
    title: "Approve listing",
    confirm: "Approve",
    reasonRequired: false,
    reasonLabel: "Message to the partner",
    tone: "gold",
    success: "Listing approved and live",
  },
  CHANGES_REQUIRED: {
    title: "Request changes",
    confirm: "Request changes",
    reasonRequired: true,
    reasonLabel: "What must the partner change?",
    tone: "dark",
    success: "Changes requested",
  },
  REJECTED: {
    title: "Reject listing",
    confirm: "Reject",
    reasonRequired: true,
    reasonLabel: "Reason for rejection",
    tone: "danger",
    success: "Listing rejected",
  },
};

/** Decisions apply to submissions still in play; deleted listings are history only. */
export const canDecide = (row: { approvalStatus: string; publicationStatus?: string }) =>
  row.publicationStatus !== "DELETED" &&
  (AWAITING_DECISION.includes(row.approvalStatus) || row.approvalStatus === "CHANGES_REQUIRED");
