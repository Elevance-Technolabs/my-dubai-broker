"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { ActionButton } from "@/components/admin/ActionButton";
import { FieldError, FieldLabel, inputClass } from "@/components/admin/Fields";
import { Modal } from "@/components/admin/Popups";
import { cn } from "@/lib/utils/cn";

/**
 * Decision dialog: optional or mandatory reason shown to the partner, plus
 * an optional internal note that only platform staff can see.
 */
export function ReasonModal({
  open,
  title,
  description,
  confirmLabel,
  reasonLabel = "Reason",
  reasonRequired = true,
  withInternalNote = false,
  tone = "dark",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  reasonLabel?: string;
  reasonRequired?: boolean;
  withInternalNote?: boolean;
  tone?: "dark" | "danger" | "gold";
  onConfirm: (reason: string, internalNote: string) => Promise<boolean | undefined> | boolean | undefined;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setReason("");
      setNote("");
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const submit = async () => {
    if (reasonRequired && reason.trim().length < 3) {
      setError("Please fill this in (at least 3 characters).");
      return;
    }
    setBusy(true);
    const ok = await onConfirm(reason.trim(), note.trim());
    setBusy(false);
    if (ok !== false) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      description={description}
      footer={
        <>
          <ActionButton size="md" onClick={onClose} disabled={busy}>
            Cancel
          </ActionButton>
          <ActionButton size="md" tone={tone === "danger" ? "dangerSolid" : tone} onClick={submit} loading={busy}>
            {confirmLabel}
          </ActionButton>
        </>
      }
    >
      <FieldLabel required={reasonRequired} optional={!reasonRequired}>
        {reasonLabel}
      </FieldLabel>
      <textarea
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setError(null);
        }}
        rows={4}
        // biome-ignore lint/a11y/noAutofocus: the first field of a pop-up the user just opened
        autoFocus
        className={cn(inputClass(!!error), "resize-none")}
      />
      <FieldError message={error} />
      {withInternalNote && (
        <div className="mt-5">
          <FieldLabel optional="staff only, never shown to the partner">Internal note</FieldLabel>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className={cn(inputClass(), "resize-none")}
          />
        </div>
      )}
    </Modal>
  );
}
