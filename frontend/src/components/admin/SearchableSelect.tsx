"use client";

import { ChevronDown } from "lucide-react";
import React, { useEffect, useState } from "react";
import { fieldClass } from "@/components/admin/Filters";
import { cn } from "@/lib/utils/cn";

export type SearchableOption = { value: string; label: string; hint?: string };

/**
 * A dropdown with a search box, for long lists (agents, developers). Same look
 * as the other fields; keyboard: type to filter, arrows to move, Enter to pick,
 * Escape to close. `allLabel` adds a first "all / none" option with value "".
 */
export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select",
  allLabel = null,
  searchPlaceholder = "Search",
  emptyText = "No matches",
  id,
  ariaLabel,
  invalid,
  className,
  triggerClassName,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  allLabel?: string | null;
  searchPlaceholder?: string;
  emptyText?: string;
  id?: string;
  ariaLabel?: string;
  invalid?: boolean;
  className?: string;
  /** Extra classes for the closed field (e.g. to match a form's input height). */
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const all = allLabel !== null ? [{ value: "", label: allLabel }, ...options] : options;
  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((o) => o.value !== "" && o.label.toLowerCase().includes(q)) : all;
  const selected = all.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the list is prepared when it opens, not while it is used
  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(
        Math.max(
          0,
          all.findIndex((o) => o.value === value),
        ),
      );
    }
  }, [open]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(shown.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (shown[active]) pick(shown[active].value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        id={id}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          fieldClass,
          "w-full min-w-[180px] flex items-center justify-between gap-2 text-left cursor-pointer",
          invalid ? "border-red-400" : "",
          triggerClassName,
        )}
      >
        <span className={cn("truncate", selected ? "" : "text-gray-400")}>{selected?.label ?? placeholder}</span>
        <ChevronDown
          size={14}
          className={cn("shrink-0 text-gray-500 transition-transform", open ? "rotate-180" : "")}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div className="absolute z-[220] left-0 mt-1 min-w-full w-max max-w-[min(24rem,calc(100vw-2rem))] bg-white border border-gray-200 shadow-xl">
          <input
            // biome-ignore lint/a11y/noAutofocus: the first field of a pop-up the user just opened
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKey}
            placeholder={searchPlaceholder}
            aria-controls={listId}
            aria-label={searchPlaceholder}
            className="w-full h-10 px-3 border-b border-gray-100 text-sm text-luxury-black placeholder:text-gray-400 focus:outline-none"
          />
          <div id={listId} role="listbox" className="max-h-64 overflow-y-auto py-1">
            {shown.length === 0 ? (
              <p className="px-3 py-2 text-sm text-gray-500">{emptyText}</p>
            ) : (
              shown.map((o, i) => (
                <div
                  key={o.value || "__all"}
                  tabIndex={-1}
                  role="option"
                  aria-selected={o.value === value}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(o.value);
                  }}
                  className={cn(
                    "px-3 py-2 text-sm cursor-pointer flex items-center justify-between gap-3",
                    i === active ? "bg-gray-50" : "",
                    o.value === value ? "text-luxury-black font-medium" : "text-gray-600",
                  )}
                >
                  <span className="truncate">{o.label}</span>
                  {o.hint && <span className="text-xs text-gray-400 shrink-0">{o.hint}</span>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
