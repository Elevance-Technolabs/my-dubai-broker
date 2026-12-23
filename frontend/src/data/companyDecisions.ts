export type Decision = "APPROVED" | "CHANGES_REQUIRED" | "REJECTED" | "SUSPENDED";

export const DECISIONS: Record<
  Decision,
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
    title: "Approve company",
    confirm: "Approve",
    reasonRequired: false,
    reasonLabel: "Message to the partner",
    tone: "gold",
    success: "Company approved",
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
    title: "Reject application",
    confirm: "Reject",
    reasonRequired: true,
    reasonLabel: "Reason for rejection",
    tone: "danger",
    success: "Company rejected",
  },
  SUSPENDED: {
    title: "Suspend company",
    confirm: "Suspend",
    reasonRequired: true,
    reasonLabel: "Reason for suspension",
    tone: "danger",
    success: "Company suspended",
  },
};

/** Which decisions make sense from each status. */
export const actionsFor = (status: string): Decision[] => {
  if (status === "SUBMITTED" || status === "PENDING_REVIEW" || status === "CHANGES_REQUIRED")
    return ["APPROVED", "CHANGES_REQUIRED", "REJECTED"];
  if (status === "APPROVED") return ["SUSPENDED"];
  if (status === "SUSPENDED" || status === "REJECTED") return ["APPROVED"];
  return [];
};

export const ACTION_LABEL: Record<Decision, string> = {
  APPROVED: "Approve",
  CHANGES_REQUIRED: "Changes",
  REJECTED: "Reject",
  SUSPENDED: "Suspend",
};
