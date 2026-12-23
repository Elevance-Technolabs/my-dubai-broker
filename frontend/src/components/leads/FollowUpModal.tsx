"use client";

import { useEffect, useState } from "react";
import { ActionButton } from "@/components/admin/ActionButton";
import { FieldError, FieldLabel, inputClass } from "@/components/admin/Fields";
import { Modal } from "@/components/admin/Popups";
import { cn } from "@/lib/utils/cn";
import { fmtGst } from "@/lib/utils/format";

export type FollowUpMode = "plan" | "reschedule" | "complete";

const pad = (n: number) => String(n).padStart(2, "0");
// Times are entered and shown in UAE time (GST, UTC+4, no daylight saving),
// like everywhere else on the platform, whatever the browser's own time zone.
const GST_OFFSET_MS = 4 * 60 * 60 * 1000;
/** A moment as the value of a datetime-local input, in UAE time. */
const toInput = (d: Date) => {
  const g = new Date(d.getTime() + GST_OFFSET_MS);
  return `${g.getUTCFullYear()}-${pad(g.getUTCMonth() + 1)}-${pad(g.getUTCDate())}T${pad(g.getUTCHours())}:${pad(g.getUTCMinutes())}`;
};
/** A datetime-local value (UAE time) as a moment. */
const fromInput = (v: string) => new Date(`${v.slice(0, 16)}:00+04:00`);
/** Tomorrow at 10:00 UAE time, the usual time for a call back. */
const tomorrowMorning = () => {
  const g = new Date(Date.now() + GST_OFFSET_MS + 24 * 60 * 60 * 1000);
  return new Date(Date.UTC(g.getUTCFullYear(), g.getUTCMonth(), g.getUTCDate(), 10, 0) - GST_OFFSET_MS);
};
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const COPY: Record<FollowUpMode, { title: string; confirm: string; noteLabel: string; placeholder: string }> = {
  plan: {
    title: "Plan follow-up",
    confirm: "Plan follow-up",
    noteLabel: "What to do",
    placeholder: "e.g. Call back as requested, send floor plans",
  },
  reschedule: {
    title: "Move follow-up",
    confirm: "Move follow-up",
    noteLabel: "Why it moved",
    placeholder: "e.g. Customer asked to talk next week",
  },
  complete: {
    title: "Mark follow-up done",
    confirm: "Mark as done",
    noteLabel: "Outcome",
    placeholder: "e.g. Called, booked a viewing for Saturday",
  },
};

/**
 * Plans, moves or closes a follow-up on an enquiry. Times are entered in UAE
 * time (GST), the time shown everywhere else on the platform.
 */
export default function FollowUpModal({
  open,
  mode,
  customerName,
  current,
  onClose,
  onSubmit,
}: {
  open: boolean;
  mode: FollowUpMode;
  customerName?: string;
  /** The follow-up's current time (move / done). */
  current?: string | null;
  onClose: () => void;
  /** Return false to keep the dialog open (e.g. the save failed). */
  onSubmit: (values: { scheduledAt?: string; note?: string }) => Promise<boolean>;
}) {
  const [when, setWhen] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needsTime = mode !== "complete";
  const copy = COPY[mode];

  // biome-ignore lint/correctness/useExhaustiveDependencies: the form is reset each time it opens
  useEffect(() => {
    if (!open) return;
    setWhen(toInput(tomorrowMorning()));
    setNote("");
    setError(null);
    setBusy(false);
  }, [open, mode]);

  const picked = when ? fromInput(when) : null;
  const pickedValid = !!picked && !Number.isNaN(picked.getTime());

  const submit = async () => {
    let scheduledAt: string | undefined;
    if (needsTime) {
      if (!pickedValid) return setError("Choose a date and time.");
      if (picked.getTime() <= Date.now()) return setError("Choose a time in the future.");
      if (picked.getTime() > Date.now() + YEAR_MS) return setError("Choose a date within the next year.");
      scheduledAt = picked.toISOString();
    }
    setBusy(true);
    const ok = await onSubmit({ scheduledAt, note: note.trim() || undefined });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={copy.title}
      description={
        mode === "complete" ? (
          <>
            The follow-up{current ? ` planned for ${fmtGst(current)}` : ""} with{" "}
            <span className="text-luxury-black">{customerName ?? "the customer"}</span> is closed and kept in the lead
            history.
          </>
        ) : (
          <>
            When should the team get back to <span className="text-luxury-black">{customerName ?? "the customer"}</span>
            ? An alert is raised if it is missed.
            {mode === "reschedule" && current ? <> Currently {fmtGst(current)}.</> : null}
          </>
        )
      }
      footer={
        <>
          <ActionButton size="md" onClick={onClose} disabled={busy}>
            Cancel
          </ActionButton>
          <ActionButton size="md" tone="dark" onClick={submit} loading={busy}>
            {copy.confirm}
          </ActionButton>
        </>
      }
    >
      {needsTime && (
        <div className="mb-5">
          <FieldLabel required htmlFor="follow-up-when">
            Date and time (UAE)
          </FieldLabel>
          <input
            id="follow-up-when"
            type="datetime-local"
            value={when}
            min={toInput(new Date())}
            max={toInput(new Date(Date.now() + YEAR_MS))}
            onChange={(e) => {
              setWhen(e.target.value);
              setError(null);
            }}
            className={inputClass(!!error)}
          />
          <FieldError message={error} />
          {pickedValid && !error && <p className="text-xs text-gray-400 mt-1.5">{fmtGst(picked)}</p>}
        </div>
      )}
      <FieldLabel optional htmlFor="follow-up-note">
        {copy.noteLabel}
      </FieldLabel>
      <textarea
        id="follow-up-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={3}
        maxLength={1000}
        placeholder={copy.placeholder}
        className={cn(inputClass(), "resize-none")}
      />
    </Modal>
  );
}
