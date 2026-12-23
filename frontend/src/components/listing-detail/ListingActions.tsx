"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { FieldLabel, inputClass } from "@/components/admin/Fields";
import { Modal } from "@/components/admin/Popups";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { cn } from "@/lib/utils/cn";
import { listingService } from "@/services/listing.service";
import { COMPANY_MANAGEMENT_ROLES, LISTING_CREATE_ROLES } from "@/types/enums";
import type { ListingRecord } from "@/types/listingRecord";

const APPROVAL_BADGE_CLASS: Record<string, string> = {
  DRAFT: "bg-gray-500",
  SUBMITTED: "bg-luxury-black",
  PENDING_REVIEW: "bg-luxury-black",
  CHANGES_REQUIRED: "bg-amber-600",
  APPROVED: "bg-luxury-gold",
  REJECTED: "bg-rose-600",
  DELETED: "bg-gray-500",
  UNPUBLISHED: "bg-gray-500",
  SOLD_OUT: "bg-luxury-black",
};

const StatusBadge = ({ status, label }: { status: string; label: string }) => (
  <span
    className={`px-3 py-1.5 text-[9px] font-medium uppercase tracking-widest text-white backdrop-blur-sm ${APPROVAL_BADGE_CLASS[status] ?? "bg-gray-400"}`}
  >
    {label}
  </span>
);

type StatusAction = {
  title: string;
  text: string;
  label: string;
  /** Asks for a reason or note when set. */
  noteLabel?: string;
  done: string;
  run: (id: string, note?: string) => ReturnType<typeof listingService.submitListing>;
  /** What the listing shows once done. */
  next: Partial<ListingRecord>;
};

const STATUS_ACTIONS = {
  unpublish: {
    title: "Unpublish listing",
    text: "The listing leaves the website and search. You can publish it again later; that goes to review before it is live.",
    label: "Unpublish",
    noteLabel: "Reason",
    done: "Listing unpublished",
    run: listingService.unpublishListing,
    next: { publicationStatus: "UNPUBLISHED", publicationLabel: "Unpublished" },
  },
  soldout: {
    title: "Mark as sold out",
    text: "The listing leaves the website and is shown as sold out. You can relist it later; that goes to review first.",
    label: "Mark as sold out",
    noteLabel: "Note",
    done: "Listing marked as sold out",
    run: listingService.markSoldOut,
    next: { publicationStatus: "SOLD_OUT", publicationLabel: "Sold out" },
  },
  republish: {
    title: "Publish again",
    text: "The listing goes to the platform team for review and is back on the website once they approve it.",
    label: "Send for review",
    done: "Sent for review. The listing goes live once it is approved.",
    run: (id) => listingService.requestRepublish(id),
    next: { approvalStatus: "SUBMITTED", approvalLabel: "Pending review" },
  },
} satisfies Record<string, StatusAction>;

/** The listing's status and everything its company can do with it. */
export function ListingActions({
  listing,
  onChange,
}: {
  listing: ListingRecord;
  onChange: (changes: Partial<ListingRecord>) => void;
}) {
  const router = useRouter();
  const { user, role } = useCurrentUser();
  const canEdit = !!role && LISTING_CREATE_ROLES.includes(role);
  // Owners and managers can delete; the listing is then kept as history.
  const canDelete = !!role && COMPANY_MANAGEMENT_ROLES.includes(role);
  const [submitting, setSubmitting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  // Unpublish / sold out / publish again: one confirmation dialog.
  const [statusAction, setStatusAction] = useState<keyof typeof STATUS_ACTIONS | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);

  const isDeleted = listing.publicationStatus === "DELETED";
  const isApproved = listing.approvalStatus === "APPROVED";
  const canSubmit = !isDeleted && ["DRAFT", "CHANGES_REQUIRED"].includes(listing.approvalStatus);
  const isLive = isApproved && ["LIVE", "PAUSED"].includes(listing.publicationStatus);
  const isUnpublished = isApproved && listing.publicationStatus === "UNPUBLISHED";
  const isSoldOut = isApproved && listing.publicationStatus === "SOLD_OUT";
  const action: StatusAction | null = statusAction && STATUS_ACTIONS[statusAction];

  const openStatusAction = (next: keyof typeof STATUS_ACTIONS) => {
    setStatusNote("");
    setStatusAction(next);
  };

  const confirmStatusAction = async () => {
    if (!action) return;
    setStatusBusy(true);
    const res = await action.run(listing.id, statusNote.trim() || undefined);
    setStatusBusy(false);
    if (!res.success) {
      toast.error(res.error || "Could not update the listing");
      return;
    }
    toast.success(action.done);
    setStatusAction(null);
    onChange(action.next);
  };

  const handleDelete = async () => {
    setDeleting(true);
    const res = await listingService.deleteListing(listing.id, deleteReason.trim() || undefined);
    setDeleting(false);
    if (!res.success) {
      toast.error(res.error || "Could not delete listing");
      return;
    }
    toast.success("Listing deleted. It is kept in your history.");
    setDeleteOpen(false);
    onChange({
      publicationStatus: "DELETED",
      publicationLabel: "Deleted",
      deleted: { at: new Date().toISOString(), byName: user?.name ?? null },
    });
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    const res = await listingService.submitListing(listing.id);
    setSubmitting(false);
    if (!res.success) {
      toast.error(res.error || "Could not submit listing");
      return;
    }
    toast.success("Submitted. The listing is now pending review.");
    onChange({ approvalStatus: "SUBMITTED", approvalLabel: "Pending review" });
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <StatusBadge
          status={
            isDeleted ? "DELETED" : isSoldOut ? "SOLD_OUT" : isUnpublished ? "UNPUBLISHED" : listing.approvalStatus
          }
          label={
            isDeleted
              ? "Deleted"
              : isSoldOut || isUnpublished
                ? listing.publicationLabel
                : `${listing.approvalLabel} · ${listing.publicationLabel}`
          }
        />
        {canSubmit && (
          <ActionButton tone="dark" onClick={handleSubmit} loading={submitting}>
            Submit for Review
          </ActionButton>
        )}
        {canEdit && !isDeleted && (
          <ActionButton onClick={() => router.push(`/listings/${listing.id}/edit`)}>Edit Listing</ActionButton>
        )}
        {canDelete && isLive && (
          <>
            <ActionButton onClick={() => openStatusAction("unpublish")}>Unpublish</ActionButton>
            <ActionButton onClick={() => openStatusAction("soldout")}>Mark as sold out</ActionButton>
          </>
        )}
        {canDelete && isUnpublished && (
          <>
            <ActionButton tone="gold" onClick={() => openStatusAction("republish")}>
              Publish again
            </ActionButton>
            <ActionButton onClick={() => openStatusAction("soldout")}>Mark as sold out</ActionButton>
          </>
        )}
        {canDelete && isSoldOut && (
          <ActionButton tone="gold" onClick={() => openStatusAction("republish")}>
            Relist
          </ActionButton>
        )}
        {canDelete && !isDeleted && (
          <ActionButton
            tone="danger"
            onClick={() => {
              setDeleteReason("");
              setDeleteOpen(true);
            }}
          >
            <Trash2 size={13} /> Delete
          </ActionButton>
        )}
      </div>

      {action && (
        <Modal
          open
          onClose={() => !statusBusy && setStatusAction(null)}
          title={statusAction === "republish" && isSoldOut ? "Relist" : action.title}
          description={
            <>
              <span className="font-medium text-luxury-black">{listing.title}</span>. {action.text}
            </>
          }
          footer={
            <>
              <ActionButton size="md" onClick={() => setStatusAction(null)} disabled={statusBusy}>
                Cancel
              </ActionButton>
              <ActionButton
                size="md"
                tone={statusAction === "republish" ? "gold" : "dark"}
                onClick={confirmStatusAction}
                loading={statusBusy}
              >
                {action.label}
              </ActionButton>
            </>
          }
        >
          {action.noteLabel && (
            <>
              <FieldLabel optional>{action.noteLabel}</FieldLabel>
              <textarea
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                rows={3}
                className={cn(inputClass(), "resize-none")}
              />
            </>
          )}
        </Modal>
      )}

      <Modal
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Delete listing"
        description={
          <>
            <span className="font-medium text-luxury-black">{listing.title}</span> will be removed from the website,
            search and your active listings. It stays in your history with all its details, leads and statistics. This
            cannot be undone.
          </>
        }
        footer={
          <>
            <ActionButton size="md" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Cancel
            </ActionButton>
            <ActionButton size="md" tone="dangerSolid" onClick={handleDelete} loading={deleting}>
              Delete listing
            </ActionButton>
          </>
        }
      >
        <FieldLabel optional>Reason</FieldLabel>
        <textarea
          value={deleteReason}
          onChange={(e) => setDeleteReason(e.target.value)}
          rows={3}
          placeholder="For example: sold, rented or withdrawn by the owner"
          className={cn(inputClass(), "resize-none")}
        />
      </Modal>
    </>
  );
}
