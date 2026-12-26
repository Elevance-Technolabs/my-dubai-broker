"use client";

import { ExternalLink } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { FieldError, FieldLabel, inputClass } from "@/components/admin/Fields";
import { StatusPill } from "@/components/admin/Pill";
import { SelectBox } from "@/components/ui/SelectBox";
import { DOCUMENT_LABELS } from "@/data/filterOptions";
import { toInputDate } from "@/lib/utils/dates";
import { fmtDate, humanize } from "@/lib/utils/format";
import { AdminService } from "@/services/admin.service";
import type { AdminCompanyDetail } from "@/types/api/admin";

export function DocumentCard({
  companyId,
  doc,
  onSaved,
}: {
  companyId: string;
  doc: AdminCompanyDetail["documents"][number];
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    documentNumber: doc.documentNumber ?? "",
    issuingAuthority: doc.issuingAuthority ?? "",
    issueDate: toInputDate(doc.issueDate),
    expiryDate: toInputDate(doc.expiryDate),
    // The pill shows the status as of today (e.g. Expiring); the form edits
    // the stored review status.
    status: doc.storedStatus ?? doc.status,
    reviewNote: doc.reviewNote ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setError(null);
  };

  const save = async () => {
    if (form.issueDate && form.expiryDate && form.expiryDate <= form.issueDate) {
      setError("Expiry date must be after the issue date.");
      return;
    }
    setSaving(true);
    const res = await AdminService.updateCompanyDocument(companyId, doc.id, {
      documentNumber: form.documentNumber || null,
      issuingAuthority: form.issuingAuthority || null,
      issueDate: form.issueDate || null,
      expiryDate: form.expiryDate || null,
      status: form.status,
      reviewNote: form.reviewNote || null,
    });
    setSaving(false);
    if (res.success) {
      toast.success("Document saved");
      onSaved();
    } else {
      setError(res.fieldErrors ? Object.values(res.fieldErrors).join(" ") : res.error || "Failed to save document");
    }
  };

  const field = (label: string, control: React.ReactNode) => (
    <div>
      <FieldLabel>{label}</FieldLabel>
      {control}
    </div>
  );
  return (
    <div className="border border-gray-100 p-6">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <p className="font-serif text-xl text-luxury-black">
            {DOCUMENT_LABELS[doc.documentType] ?? humanize(doc.documentType)}
          </p>
          <p className="text-xs text-gray-400 mt-1">Uploaded {fmtDate(doc.createdAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <StatusPill status={doc.status} />
          {doc.viewUrl && (
            <a
              href={doc.viewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-4 border border-gray-200 text-[10px] font-medium uppercase tracking-[0.15em] text-luxury-black hover:border-luxury-gold hover:text-luxury-gold transition-colors"
            >
              View <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
        {field(
          "Document number",
          <input
            className={inputClass()}
            value={form.documentNumber}
            onChange={(e) => set("documentNumber", e.target.value)}
          />,
        )}
        {field(
          "Issuing authority",
          <input
            className={inputClass()}
            value={form.issuingAuthority}
            onChange={(e) => set("issuingAuthority", e.target.value)}
          />,
        )}
        {field(
          "Issue date",
          <input
            type="date"
            className={inputClass()}
            value={form.issueDate}
            onChange={(e) => set("issueDate", e.target.value)}
          />,
        )}
        {field(
          "Expiry date",
          <input
            type="date"
            className={inputClass()}
            value={form.expiryDate}
            onChange={(e) => set("expiryDate", e.target.value)}
          />,
        )}
        {field(
          "Review status",
          <SelectBox className={inputClass()} value={form.status} onChange={(e) => set("status", e.target.value)}>
            {["UPLOADED", "UNDER_REVIEW", "VALID", "MISSING"].map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </SelectBox>,
        )}
        {field(
          "Review note",
          <input
            className={inputClass()}
            value={form.reviewNote}
            onChange={(e) => set("reviewNote", e.target.value)}
            placeholder="Optional"
          />,
        )}
      </div>
      <FieldError message={error} />
      <div className="flex justify-end mt-5">
        <ActionButton tone="dark" size="md" onClick={save} loading={saving}>
          Save document
        </ActionButton>
      </div>
    </div>
  );
}
