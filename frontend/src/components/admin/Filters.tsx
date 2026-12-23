"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { SearchableSelect } from "@/components/admin/SearchableSelect";
import { cn } from "@/lib/utils/cn";

export const fieldClass =
  "h-10 px-3 border border-gray-200 bg-white text-sm text-luxury-black focus:outline-none focus:border-luxury-gold transition-colors";

export function FilterBar({ children, onReset }: { children: React.ReactNode; onReset?: () => void }) {
  return (
    <div className="bg-white border border-gray-100 p-5 mb-6">
      <div className="flex flex-wrap items-end gap-3">
        {children}
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="h-10 px-4 text-[10px] font-medium uppercase tracking-[0.15em] text-gray-500 hover:text-luxury-gold transition-colors cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

export function FilterField({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is passed in as children
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-[10px] uppercase tracking-widest text-gray-500">{label}</span>
      {children}
    </label>
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "All",
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  allLabel?: string | null;
  className?: string;
}) {
  return (
    <FilterField label={label} className={className}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(fieldClass, "min-w-[150px]")}>
        {allLabel !== null && <option value="">{allLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FilterField>
  );
}

/** A searchable dropdown in a filter bar (label above, like FilterSelect). */
export function FilterSearchSelect({
  label,
  ...props
}: { label: string } & React.ComponentProps<typeof SearchableSelect>) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] uppercase tracking-widest text-gray-500">{label}</span>
      <SearchableSelect ariaLabel={label} {...props} />
    </div>
  );
}

/** Text search that reports its value 400ms after the user stops typing. */
export function SearchField({
  label = "Search",
  value,
  onChange,
  placeholder,
  className,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only typing restarts the delay
  useEffect(() => {
    const t = setTimeout(() => {
      if (draft.trim() !== value) onChange(draft.trim());
    }, 400);
    return () => clearTimeout(t);
  }, [draft]);
  return (
    <FilterField label={label} className={className}>
      <input
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        className={cn(fieldClass, "min-w-[220px]")}
      />
    </FilterField>
  );
}

export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <FilterField label={label}>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass} />
    </FilterField>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  min?: number;
  max?: number;
  placeholder?: string;
}) {
  return (
    <FilterField label={label}>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn(fieldClass, "w-24")}
      />
    </FilterField>
  );
}
