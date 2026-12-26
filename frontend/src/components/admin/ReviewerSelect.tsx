"use client";

import { useEffect, useState } from "react";
import { SelectBox } from "@/components/ui/SelectBox";

/**
 * Reviewer dropdown that saves on change. The new choice shows immediately
 * with a spinner, the control is locked until the save finishes, and it
 * reverts if the save fails.
 */
export function ReviewerSelect({
  value,
  reviewers,
  onSave,
  className,
  ariaLabel = "Assigned reviewer",
}: {
  value: string | null | undefined;
  reviewers: { id: string; name: string }[];
  onSave: (reviewerId: string | null) => Promise<boolean>;
  className?: string;
  ariaLabel?: string;
}) {
  const [current, setCurrent] = useState(value ?? "");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!saving) setCurrent(value ?? "");
  }, [value, saving]);

  const change = async (next: string) => {
    const previous = current;
    setCurrent(next);
    setSaving(true);
    const ok = await onSave(next || null);
    setSaving(false);
    if (!ok) setCurrent(previous);
  };

  return (
    <SelectBox
      value={current}
      saving={saving}
      aria-label={ariaLabel}
      onChange={(e) => change(e.target.value)}
      wrapperClassName={className}
      className="h-9 border border-gray-200 bg-white text-sm text-luxury-black focus:outline-none focus:border-luxury-gold transition-colors disabled:bg-gray-50 disabled:text-gray-400"
    >
      <option value="">Unassigned</option>
      {reviewers.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </SelectBox>
  );
}
