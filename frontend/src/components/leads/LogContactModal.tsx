"use client";

import { Mail, MessageCircle, Phone, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { ActionButton } from "@/components/admin/ActionButton";
import { FieldError, FieldLabel, inputClass } from "@/components/admin/Fields";
import { Modal } from "@/components/admin/Popups";
import { cn } from "@/lib/utils/cn";
import { CONTACT_TYPE_LABELS, type ContactType } from "@/services/lead.service";

const OPTIONS: { type: ContactType; icon: typeof Phone }[] = [
  { type: "CALL", icon: Phone },
  { type: "WHATSAPP", icon: MessageCircle },
  { type: "EMAIL", icon: Mail },
  { type: "MEETING", icon: Users },
];

/**
 * Records how the customer was contacted. A logged contact is what counts as
 * the team's response (changing the status alone does not).
 */
export default function LogContactModal({
  open,
  customerName,
  title = "Log contact",
  confirmLabel = "Save contact",
  onClose,
  onSubmit,
}: {
  open: boolean;
  customerName?: string;
  title?: string;
  confirmLabel?: string;
  onClose: () => void;
  /** Return false to keep the dialog open (e.g. the save failed). */
  onSubmit: (type: ContactType, note: string) => Promise<boolean>;
}) {
  const [type, setType] = useState<ContactType | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setType(null);
      setNote("");
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const submit = async () => {
    if (!type) {
      setError("Choose how you contacted the customer.");
      return;
    }
    setBusy(true);
    const ok = await onSubmit(type, note.trim());
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      description={
        <>
          How did you reach {customerName ? <span className="text-luxury-black">{customerName}</span> : "the customer"}?
          This is saved with the time and your name, and counts as your response.
        </>
      }
      footer={
        <>
          <ActionButton size="md" onClick={onClose} disabled={busy}>
            Cancel
          </ActionButton>
          <ActionButton size="md" tone="dark" onClick={submit} loading={busy}>
            {confirmLabel}
          </ActionButton>
        </>
      }
    >
      <FieldLabel required>Contacted by</FieldLabel>
      <div role="radiogroup" aria-label="Contacted by" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {OPTIONS.map(({ type: t, icon: Icon }) => (
          // biome-ignore lint/a11y/useSemanticElements: icon tiles, announced as choices
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => {
              setType(t);
              setError(null);
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-2 h-20 border text-[10px] uppercase tracking-widest transition-colors",
              type === t
                ? "border-luxury-gold bg-luxury-gold/10 text-luxury-black"
                : "border-gray-200 text-gray-500 hover:border-gray-400",
            )}
          >
            <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
            {CONTACT_TYPE_LABELS[t]}
          </button>
        ))}
      </div>
      <FieldError message={error} />

      <div className="mt-5">
        <FieldLabel optional>What happened</FieldLabel>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="e.g. Called, interested, viewing on Sunday"
          className={cn(inputClass(), "resize-none")}
        />
      </div>
    </Modal>
  );
}
