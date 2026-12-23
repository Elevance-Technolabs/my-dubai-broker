"use client";

import { ExternalLink, FileText, X } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton, actionLinkClass } from "@/components/admin/ActionButton";
import { SectionCard } from "@/components/admin/Cards";
import { FieldError, FieldLabel, inputClass } from "@/components/admin/Fields";
import { Pill } from "@/components/admin/Pill";
import { Modal } from "@/components/admin/Popups";
import { ReasonModal } from "@/components/admin/ReasonModal";
import { cn } from "@/lib/utils/cn";
import { fmtDate } from "@/lib/utils/format";
import {
  earliestPermitEnd,
  formatPermitDate,
  type ListingPermits,
  type Permit,
  permitFileProblem,
  permitService,
} from "@/services/permit.service";

/** The permit PDF picker, in the listing form's style. */
export function PermitDocumentField({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: File | null | undefined;
  onChange: (file: File | null) => void;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      {value ? (
        <div className="flex items-center justify-between gap-3 border border-gray-200 bg-gray-50/60 px-4 py-3">
          <span className="flex items-center gap-2 min-w-0 text-sm text-luxury-black">
            <FileText size={16} className="text-luxury-gold shrink-0" aria-hidden="true" />
            <span className="truncate">{value.name}</span>
          </span>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-gray-400 hover:text-rose-600 transition-colors"
            aria-label="Remove the permit document"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          id={id}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "w-full flex items-center justify-center gap-2 border border-dashed px-4 py-4 text-[10px] uppercase tracking-widest transition-colors",
            error
              ? "border-red-400 bg-red-50 text-red-500"
              : "border-gray-300 text-gray-500 hover:border-luxury-gold hover:text-luxury-gold",
          )}
        >
          <FileText size={14} aria-hidden="true" /> Choose permit PDF (max 5 MB)
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const problem = permitFileProblem(file);
          if (problem) toast.error(problem);
          else onChange(file);
        }}
      />
      {error && <p className="text-xs text-red-500 mt-1.5">{error}</p>}
    </div>
  );
}

const daysText = (days: number) => (days === 0 ? "Expires today" : `Expires in ${days} day${days === 1 ? "" : "s"}`);

function PermitStatus({ permit }: { permit: Permit }) {
  if (permit.expired) return <Pill tone="red">Expired</Pill>;
  if (permit.daysLeft <= 7) return <Pill tone="amber">{daysText(permit.daysLeft)}</Pill>;
  return <Pill tone="green">Active</Pill>;
}

function PermitRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-luxury-black text-right">{value}</dd>
    </div>
  );
}

const ViewDocument = ({ permit }: { permit: Permit }) => (
  <a href={permit.documentUrl} target="_blank" rel="noopener noreferrer" className={actionLinkClass()}>
    View permit <ExternalLink size={11} aria-hidden="true" />
  </a>
);

/**
 * A Real Estate listing's permit for its company or platform staff: the
 * current permit, a renewal waiting for review, and the last one turned down.
 * The company can upload a new permit; staff approve or reject a renewal.
 */
export function ListingPermitPanel({
  listingId,
  viewer,
  canUpload = false,
  canDecide = false,
  onChanged,
}: {
  listingId: string;
  viewer: "company" | "staff";
  canUpload?: boolean;
  canDecide?: boolean;
  /** After a renewal is sent, approved or rejected (e.g. to reload the listing). */
  onChanged?: () => void;
}) {
  const [permits, setPermits] = useState<ListingPermits | null>(null);
  const [failed, setFailed] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [approving, setApproving] = useState(false);

  const load = useCallback(async () => {
    const res = await permitService.get(listingId);
    if (res.success && res.data) setPermits(res.data);
    else setFailed(true);
  }, [listingId]);

  useEffect(() => {
    load();
  }, [load]);

  if (failed) {
    return (
      <SectionCard title="Permit">
        <p className="text-sm text-gray-500">The permit could not be loaded. Refresh the page to try again.</p>
      </SectionCard>
    );
  }
  if (!permits?.required) return null;

  const { current, pending, rejected } = permits;
  const changed = () => {
    load();
    onChanged?.();
  };

  const approve = async () => {
    setApproving(true);
    const res = await permitService.approve(listingId);
    setApproving(false);
    if (!res.success) {
      toast.error(res.error || "Could not approve the permit");
      return;
    }
    toast.success("Permit approved");
    changed();
  };

  const reject = async (reason: string) => {
    const res = await permitService.reject(listingId, reason);
    if (!res.success) {
      toast.error(res.error || "Could not reject the permit");
      return false;
    }
    toast.success("Permit rejected. The company has been told why.");
    setRejectOpen(false);
    changed();
    return true;
  };

  return (
    <SectionCard
      title="Permit"
      actions={
        canUpload && (
          <ActionButton
            tone={current?.expired || (current && current.daysLeft <= 7) ? "gold" : "outline"}
            onClick={() => setUploadOpen(true)}
          >
            Upload new permit
          </ActionButton>
        )
      }
    >
      <div className="space-y-5 text-sm">
        {current ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[10px] uppercase tracking-widest text-gray-500">Current permit</span>
              <PermitStatus permit={current} />
            </div>
            <dl className="space-y-2">
              <PermitRow label="Permit number" value={current.number} />
              <PermitRow label="Valid until" value={formatPermitDate(current.expiresOn)} />
            </dl>
            <ViewDocument permit={current} />
            {current.expired && !pending && (
              <p className="p-3 bg-rose-50/60 border-l-2 border-rose-500 text-luxury-black">
                {viewer === "company"
                  ? "This permit has ended, so the listing is off the website. Upload the renewed permit to put it back once it is approved."
                  : "This permit has ended, so the listing is off the website until a renewed permit is approved."}
              </p>
            )}
          </div>
        ) : (
          !pending && (
            <p className="p-3 bg-rose-50/60 border-l-2 border-rose-500 text-luxury-black">
              {viewer === "company"
                ? "This listing has no approved permit, so it cannot be on the website. Upload its permit to send it for review."
                : "This listing has no approved permit, so it cannot be on the website."}
            </p>
          )
        )}

        {pending && (
          <div className="space-y-3 p-4 bg-luxury-gold/5 border-l-2 border-luxury-gold">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[10px] uppercase tracking-widest text-luxury-gold">
                {current ? "Renewal waiting for review" : "Waiting for review"}
              </span>
              <span className="text-xs text-gray-500">Sent {fmtDate(pending.submittedAt)}</span>
            </div>
            <dl className="space-y-2">
              <PermitRow label="Permit number" value={pending.number} />
              <PermitRow label="Valid until" value={formatPermitDate(pending.expiresOn)} />
            </dl>
            {viewer === "company" && current && !current.expired && (
              <p className="text-gray-600">The current permit stays in force until this one is approved.</p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <ViewDocument permit={pending} />
              {canDecide && (
                <>
                  <ActionButton tone="gold" onClick={approve} loading={approving}>
                    Approve permit
                  </ActionButton>
                  <ActionButton tone="danger" onClick={() => setRejectOpen(true)} disabled={approving}>
                    Reject permit
                  </ActionButton>
                </>
              )}
            </div>
          </div>
        )}

        {rejected && !pending && (
          <div className="space-y-2 p-4 bg-rose-50/60 border-l-2 border-rose-500">
            <span className="text-[10px] uppercase tracking-widest text-rose-600">Last upload not approved</span>
            <p className="text-luxury-black">
              Permit {rejected.number}: {rejected.rejectionReason}
            </p>
          </div>
        )}
      </div>

      {uploadOpen && (
        <UploadPermitModal
          listingId={listingId}
          renewing={!!current}
          onClose={() => setUploadOpen(false)}
          onSent={() => {
            setUploadOpen(false);
            changed();
          }}
        />
      )}
      <ReasonModal
        open={rejectOpen}
        title="Reject permit"
        description="The company keeps its current permit and is told why."
        confirmLabel="Reject"
        reasonLabel="Reason for the company"
        tone="danger"
        onConfirm={reject}
        onClose={() => setRejectOpen(false)}
      />
    </SectionCard>
  );
}

function UploadPermitModal({
  listingId,
  renewing,
  onClose,
  onSent,
}: {
  listingId: string;
  renewing: boolean;
  onClose: () => void;
  onSent: () => void;
}) {
  const [number, setNumber] = useState("");
  const [document, setDocument] = useState<File | null>(null);
  const [expiresOn, setExpiresOn] = useState("");
  const [errors, setErrors] = useState<{ number?: string; document?: string; expiresOn?: string }>({});
  const [busy, setBusy] = useState(false);
  const minDate = earliestPermitEnd();

  const send = async () => {
    const next: typeof errors = {};
    if (!number.trim()) next.number = "Enter the permit number.";
    if (!document) next.document = "Upload the permit document (PDF).";
    if (!expiresOn) next.expiresOn = "Enter the permit end date.";
    else if (expiresOn < minDate) next.expiresOn = "The permit end date must be in the future.";
    setErrors(next);
    if (Object.keys(next).length || !document) return;

    setBusy(true);
    try {
      const res = await permitService.submit(listingId, { number, document, expiresOn });
      if (!res.success) {
        toast.error(res.error || "Could not send the permit");
        return;
      }
      toast.success("Permit sent for review");
      onSent();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the permit");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      title="Upload new permit"
      description={
        renewing
          ? "The new permit is reviewed by the platform team. Until it is approved, the current permit stays in force."
          : "The permit is reviewed by the platform team before the listing can be on the website."
      }
      footer={
        <>
          <ActionButton size="md" onClick={onClose} disabled={busy}>
            Cancel
          </ActionButton>
          <ActionButton size="md" tone="dark" onClick={send} loading={busy}>
            Send for review
          </ActionButton>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <FieldLabel required htmlFor="renewal-permit-number">
            Permit number
          </FieldLabel>
          <input
            id="renewal-permit-number"
            value={number}
            maxLength={100}
            onChange={(e) => setNumber(e.target.value)}
            className={inputClass(!!errors.number)}
          />
          <FieldError message={errors.number} />
        </div>
        <div>
          <FieldLabel required htmlFor="renewal-permit-document">
            Permit document
          </FieldLabel>
          <PermitDocumentField
            id="renewal-permit-document"
            value={document}
            onChange={setDocument}
            error={errors.document}
          />
        </div>
        <div>
          <FieldLabel required htmlFor="renewal-permit-expires">
            Permit end date
          </FieldLabel>
          <input
            id="renewal-permit-expires"
            type="date"
            min={minDate}
            value={expiresOn}
            onChange={(e) => setExpiresOn(e.target.value)}
            className={inputClass(!!errors.expiresOn)}
          />
          <FieldError message={errors.expiresOn} />
        </div>
      </div>
    </Modal>
  );
}
