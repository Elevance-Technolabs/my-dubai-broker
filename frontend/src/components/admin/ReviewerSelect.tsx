"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { InlineSpinner } from "@/components/admin/Spinner";
import { cn } from "@/lib/utils/cn";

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
    <div className={cn("relative", className)}>
      <select
        value={current}
        disabled={saving}
        aria-label={ariaLabel}
        aria-busy={saving}
        onChange={(e) => change(e.target.value)}
        className={cn(
          "w-full h-9 pl-3 pr-9 appearance-none border border-gray-200 bg-white text-sm text-luxury-black focus:outline-none focus:border-luxury-gold transition-colors cursor-pointer disabled:cursor-wait disabled:bg-gray-50",
          saving ? "text-gray-400" : null,
        )}
      >
        <option value="">Unassigned</option>
        {reviewers.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      {saving ? (
        <InlineSpinner className="absolute right-3 top-1/2 -translate-y-1/2 text-luxury-gold pointer-events-none" />
      ) : (
        <ChevronDown
          size={14}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
        />
      )}
    </div>
  );
}
