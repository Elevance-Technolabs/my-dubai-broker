/**
 * Plain-English names for audit events, and whether each one is a major or a
 * minor change (PDF Change 20). Shared by the Audit Log, Company 360 and the
 * user profile timelines.
 */

const LABELS: Record<string, string> = {
  "listing.approval.approved": "Listing approved",
  "listing.approval.rejected": "Listing rejected",
  "listing.approval.changes_required": "Changes requested on listing",
  "listing.approval.submitted": "Listing submitted",
  "listing.approval.pending_review": "Listing review started",
  "listing.changes_approved": "Edits to live listing approved",
  "listing.changes_rejected": "Edits to live listing rejected",
  "listing.changes_submitted": "Edits to live listing sent for review",
  "listing.agent_phone_blocked": "Agent number hidden from website",
  "listing.agent_phone_allowed": "Agent number allowed on website",
  "listing.reviewer_assigned": "Listing reviewer assigned",
  "listing.created": "Listing created",
  "listing.updated": "Listing edited",
  "listing.deleted": "Listing deleted",
  "listing.restored": "Listing restored",
  "listing.unpublished": "Listing unpublished",
  "listing.republished": "Listing republished",
  "listing.sold_out": "Listing marked sold out",
  "listing.paused": "Listing paused",
  "company.status.approved": "Company approved",
  "company.status.rejected": "Company rejected",
  "company.status.suspended": "Company suspended",
  "company.status.changes_required": "Changes requested on company",
  "company.status.pending_review": "Company review started",
  "company.reviewer_assigned": "Company reviewer assigned",
  "company.resubmitted": "Company registration resubmitted",
  "company.document_updated": "Company document updated",
  "company.profile_updated": "Company profile edited",
  "user.role_changed": "User role changed",
  "user.permissions_updated": "User permissions changed",
  "user.deactivated": "User deactivated",
  "user.reactivated": "User reactivated",
  "invitation.sent": "Invitation sent",
  "invitation.accepted": "Invitation accepted",
  "invitation.revoked": "Invitation revoked",
  "config.quality_rules_changed": "Quality score rules changed",
  "config.ranking_rules_changed": "Search ranking weights changed",
  "config.alert_thresholds_changed": "Alert thresholds changed",
  "config.developers_changed": "Property developer list changed",
  "config.scores_recalculated": "Scores recalculated",
  "deal.submitted": "Closed deal reported",
  "deal.resubmitted": "Closed deal updated",
  "deal.approved": "Closed deal verified",
  "deal.rejected": "Closed deal rejected",
  "deal.more_info_required": "More evidence requested for deal",
  "lead.reassigned": "Lead reassigned",
  "lead.assigned": "Lead assigned",
};

/** Minor = small edits that are still recorded; everything else is major. */
const MINOR = new Set([
  "listing.updated",
  "listing.reviewer_assigned",
  "company.reviewer_assigned",
  "company.profile_updated",
  "invitation.sent",
  "invitation.accepted",
  "invitation.revoked",
  "lead.reassigned",
  "lead.assigned",
  "config.scores_recalculated",
]);

export const auditLabel = (action: string) =>
  LABELS[action] ??
  action
    .replace(/[._]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());

export const auditSeverity = (action: string): "major" | "minor" => (MINOR.has(action) ? "minor" : "major");

const FIELD_LABELS: Record<string, string> = {
  approvalStatus: "Approval",
  publicationStatus: "Publication",
  status: "Status",
  role: "Role",
  reviewerId: "Reviewer",
  assignedReviewerId: "Reviewer",
  salePrice: "Price",
  title: "Title",
  description: "Description",
  photos: "Photos",
  primaryName: "Agent name",
  primaryPhone: "Agent number",
  showPrimaryPhone: "Show agent number",
  primaryPhoneBlocked: "Agent number hidden",
};

export const fieldLabel = (key: string) => {
  const k = key.replace(/^details\./, "");
  return (
    FIELD_LABELS[k] ??
    k
      .replace(/_/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .replace(/^./, (c) => c.toUpperCase())
      .trim()
  );
};

const show = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.map(show).join(", ") : "—";
  if (typeof v === "object") return JSON.stringify(v);
  if (typeof v === "boolean") return v ? "Yes" : "No";
  // Status codes (SOLD_OUT, CHANGES_REQUIRED) read as words.
  if (typeof v === "string" && /^[A-Z][A-Z_]+$/.test(v))
    return v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, " ");
  return String(v);
};

type RuleRow = { component?: string; maxPoints?: number; weight?: number; isActive?: boolean } | null;

/** Rule lists ([{component, maxPoints|weight, isActive}]) become one value per component. */
const asRecord = (v: unknown): Record<string, unknown> => {
  if (Array.isArray(v)) {
    const out: Record<string, unknown> = {};
    for (const r of v as RuleRow[]) {
      if (!r || typeof r !== "object" || !r.component) continue;
      const amount =
        r.maxPoints != null
          ? `${r.maxPoints} pts`
          : r.weight != null
            ? `${Math.round(Number(r.weight) * 10) / 10}%`
            : "";
      out[r.component] = `${amount}${r.isActive === false ? " (off)" : ""}`.trim();
    }
    return out;
  }
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
};

/** Before → after rows for an audit event (fields present in either side). */
export const auditChanges = (previous: unknown, next: unknown) => {
  const a = asRecord(previous);
  const b = asRecord(next);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys.map((k) => ({
    key: k,
    label: fieldLabel(k),
    from: k in a ? show(a[k]) : "—",
    to: k in b ? show(b[k]) : "—",
  }));
};
