"use client";

import { FileText, Paperclip, X as XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { FieldError, FieldLabel, inputClass } from "@/components/admin/Fields";
import { Modal } from "@/components/admin/Popups";
import { SelectBox } from "@/components/ui/SelectBox";
import { cn } from "@/lib/utils/cn";
import { today } from "@/lib/utils/dates";
import { type DealClaim, DealService, type DealType } from "@/services/deal.service";
import { UploadService } from "@/services/upload.service";

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
const MAX_FILES = 10;
const MAX_BYTES = 5 * 1024 * 1024;

const kb = (n: number) =>
  n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

/**
 * Report a closed deal for one My Dubai Broker enquiry, with private evidence.
 * The platform verifies it; only verified deals count. With `existing`, the
 * company answers a "more information needed" request (details + extra files).
 */
export default function ReportDealModal({
  open,
  leadId,
  customerName,
  listingTitle,
  existing,
  onClose,
  onSaved,
}: {
  open: boolean;
  leadId: string;
  customerName?: string;
  listingTitle?: string;
  existing?: DealClaim | null;
  onClose: () => void;
  onSaved: (claim: DealClaim) => void;
}) {
  const [dealType, setDealType] = useState<DealType>("SALE");
  const [value, setValue] = useState("");
  const [currency, setCurrency] = useState("AED");
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDealType(existing?.dealType ?? "SALE");
    setValue(existing ? String(existing.value) : "");
    setCurrency(existing?.currency ?? "AED");
    setDate(existing ? existing.transactionDate.slice(0, 10) : today());
    setNotes(existing?.notes ?? "");
    setFiles([]);
    setErrors({});
    setBusy(false);
  }, [open, existing]);

  const addFiles = (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    const bad = picked.filter((f) => !ACCEPT.split(",").includes(f.type) || f.size > MAX_BYTES);
    if (bad.length) toast.error(`${bad.map((f) => `"${f.name}"`).join(", ")}: use PDF, JPG, PNG or WebP up to 5 MB.`);
    const room = MAX_FILES - files.length;
    setFiles((cur) => [...cur, ...picked.filter((f) => !bad.includes(f)).slice(0, room)]);
    setErrors((e) => ({ ...e, files: "" }));
  };

  const submit = async () => {
    const amount = Number(value);
    const next: Record<string, string> = {};
    if (!value || !Number.isFinite(amount) || amount <= 0) next.value = "Enter the transaction value.";
    if (!date) next.date = "Choose the transaction date.";
    else if (date > today()) next.date = "The transaction date cannot be in the future.";
    if (!existing && files.length === 0) next.files = "Add at least one evidence file.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const uploads = [];
      for (const file of files) {
        const up = await UploadService.uploadImage(file, {
          documents: true,
          context: "deal-evidence",
          optimize: false,
        });
        uploads.push({ uploadId: up.uploadId, name: file.name });
      }
      const payload = {
        dealType,
        value: amount,
        currency,
        transactionDate: date,
        notes: notes.trim() || undefined,
        evidence: uploads,
      };
      const res = existing ? await DealService.update(existing.id, payload) : await DealService.submit(leadId, payload);
      if (!res.success || !res.data) {
        await Promise.all(uploads.map((u) => UploadService.remove(u.uploadId)));
        toast.error(res.error || "Could not send the deal");
        return;
      }
      toast.success(existing ? "Deal updated and sent again for verification" : "Deal sent for verification");
      onSaved(res.data);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload the files");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      width="max-w-xl"
      title={existing ? "Update closed deal" : "Report closed deal"}
      description={
        existing?.status === "MORE_INFO_REQUIRED" && existing.decisionReason ? (
          <span>
            <span className="text-luxury-black">Requested by the platform:</span> {existing.decisionReason}
          </span>
        ) : (
          <>
            For {customerName ? <span className="text-luxury-black">{customerName}</span> : "this enquiry"}
            {listingTitle ? <> on {listingTitle}</> : null}. My Dubai Broker checks the evidence before the deal counts
            as a verified MDB-generated transaction. Marking the lead as Won does not verify it.
          </>
        )
      }
      footer={
        <>
          <ActionButton size="md" onClick={onClose} disabled={busy}>
            Cancel
          </ActionButton>
          <ActionButton size="md" tone="dark" onClick={submit} loading={busy}>
            {existing ? "Send again" : "Send for verification"}
          </ActionButton>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <FieldLabel required>Deal type</FieldLabel>
          <SelectBox
            value={dealType}
            onChange={(e) => setDealType(e.target.value as DealType)}
            className={inputClass()}
          >
            <option value="SALE">Sale</option>
            <option value="RENTAL">Rental</option>
            <option value="CHARTER">Charter</option>
          </SelectBox>
        </div>
        <div>
          <FieldLabel required>Transaction date</FieldLabel>
          <input
            type="date"
            value={date}
            max={today()}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass(!!errors.date)}
          />
          <FieldError message={errors.date} />
        </div>
        <div>
          <FieldLabel required>Transaction value</FieldLabel>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={inputClass(!!errors.value)}
          />
          <FieldError message={errors.value} />
        </div>
        <div>
          <FieldLabel required>Currency</FieldLabel>
          <SelectBox value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass()}>
            {["AED", "USD", "EUR", "GBP", "SAR", "QAR"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectBox>
        </div>
      </div>

      <div className="mt-5">
        <FieldLabel required={!existing} optional={existing ? "add more if asked" : undefined}>
          Evidence
        </FieldLabel>
        <p className="text-xs text-gray-400 mb-3 leading-relaxed">
          Sale: title deed or transfer confirmation. Rental: Ejari or tenancy contract. Charter: signed charter
          agreement. You may black out personal details; the owner&apos;s Emirates ID is not needed. Files are private
          to your company and the platform reviewers.
        </p>
        {existing && existing.evidence.length > 0 && (
          <p className="text-xs text-gray-500 mb-2">{existing.evidence.length} file(s) already sent.</p>
        )}
        {files.length > 0 && (
          <ul className="mb-3 divide-y divide-gray-100 border border-gray-100">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-3 px-3 py-2 text-xs">
                <FileText size={14} className="text-gray-400 shrink-0" aria-hidden="true" />
                <span className="truncate flex-1">{f.name}</span>
                <span className="text-gray-400">{kb(f.size)}</span>
                <button
                  type="button"
                  onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}
                  aria-label={`Remove ${f.name}`}
                  className="text-gray-400 hover:text-red-600"
                  disabled={busy}
                >
                  <XIcon size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {files.length < MAX_FILES && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className={cn(
              "w-full h-14 border border-dashed flex items-center justify-center gap-2 text-[10px] uppercase tracking-widest text-gray-500 hover:border-luxury-gold hover:text-luxury-gold transition-colors",
              errors.files ? "border-red-400 bg-red-50" : "border-gray-300",
            )}
          >
            <Paperclip size={14} aria-hidden="true" /> Add files (PDF, JPG, PNG, WebP · 5 MB each)
          </button>
        )}
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <FieldError message={errors.files} />
      </div>

      <div className="mt-5 mb-2">
        <FieldLabel optional>Notes for the reviewer</FieldLabel>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          maxLength={2000}
          className={cn(inputClass(), "resize-none")}
        />
      </div>
    </Modal>
  );
}
