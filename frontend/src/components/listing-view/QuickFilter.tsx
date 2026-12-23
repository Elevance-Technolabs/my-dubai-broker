"use client";

import { ChevronDown } from "lucide-react";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { FIELD_LABELS, type FilterField } from "@/data/listingFilters";
import { clearFields, isFieldActive, type VisitorFilters } from "@/lib/listingFilters";
import { cn } from "@/lib/utils/cn";
import FilterFields from "./FilterFields";

export const PILL_CLASS =
  "flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-full text-xs font-bold uppercase transition-all hover:border-black";

type FieldProps = Omit<ComponentProps<typeof FilterFields>, "fields" | "onChange">;

type PanelProps = FieldProps & { field: FilterField; onApply: (filters: VisitorFilters) => void };

const Panel = ({ field, filters, onApply, ...rest }: PanelProps) => {
  const [draft, setDraft] = useState(filters);

  return (
    <div className="absolute left-0 top-full z-40 mt-2 w-full md:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl p-6">
      <div className="max-h-[50vh] overflow-y-auto">
        <FilterFields fields={[field]} filters={draft} onChange={setDraft} {...rest} />
      </div>
      <div className="flex items-center justify-between gap-4 mt-6">
        <button
          type="button"
          onClick={() => onApply(clearFields(filters, [field]))}
          className="text-sm font-medium text-slate-500 hover:text-black underline underline-offset-4"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => onApply(draft)}
          className="px-6 h-11 bg-[#1A1A1A] text-white font-bold text-xs uppercase rounded-lg hover:bg-black transition-colors"
        >
          Show listings
        </button>
      </div>
    </div>
  );
};

/** One filter with a button of its own and a small panel under it. */
const QuickFilter = ({ onApply, ...props }: PanelProps) => {
  const { field, filters } = props;
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isActive = isFieldActive(filters, field);

  useEffect(() => {
    if (!isOpen) return;
    const onPress = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  return (
    // On a phone the panel is as wide as the row of buttons, not as its own button.
    <div ref={ref} className="md:relative">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(PILL_CLASS, isActive && "border-black bg-slate-100")}
      >
        {FIELD_LABELS[field]}
        <ChevronDown size={14} className={cn("transition-transform", isOpen && "rotate-180")} />
      </button>
      {isOpen && (
        <Panel
          {...props}
          onApply={(next) => {
            setIsOpen(false);
            onApply(next);
          }}
        />
      )}
    </div>
  );
};

export default QuickFilter;
