"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: { key: T; label: string; count?: number }[];
  active: T;
  onChange: (key: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-x-8 gap-y-2 border-b border-gray-100", className)}>
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className={cn(
            "-mb-px pb-3 border-b-2 text-[11px] font-medium uppercase tracking-[0.15em] transition-colors cursor-pointer",
            active === t.key
              ? "border-luxury-gold text-luxury-black"
              : "border-transparent text-gray-400 hover:text-luxury-black",
          )}
        >
          {t.label}
          {t.count != null && (
            <span className={cn("ml-2", active === t.key ? "text-luxury-gold" : "text-gray-300")}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onChange,
}: {
  page: number;
  totalPages: number;
  total?: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1)
    return total != null ? (
      <p className="text-xs text-gray-500 mt-4">
        {total} result{total === 1 ? "" : "s"}
      </p>
    ) : null;
  return (
    <div className="flex items-center justify-between mt-4">
      <p className="text-xs text-gray-500">
        Page {page} of {totalPages}
        {total != null && ` · ${total} results`}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="h-9 w-9 flex items-center justify-center border border-gray-200 hover:border-luxury-gold hover:text-luxury-gold transition-colors disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:text-inherit cursor-pointer"
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="h-9 w-9 flex items-center justify-center border border-gray-200 hover:border-luxury-gold hover:text-luxury-gold transition-colors disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:text-inherit cursor-pointer"
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
