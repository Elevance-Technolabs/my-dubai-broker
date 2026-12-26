"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type React from "react";
import { Children } from "react";
import type { Tone } from "@/components/admin/Pill";
import { cn } from "@/lib/utils/cn";

const VALUE_TONE: Partial<Record<Tone, string>> = {
  red: "text-rose-600",
  amber: "text-amber-600",
  green: "text-emerald-600",
};

/** Columns for a number of tiles, so that no tile is left alone on a line. */
const STAT_COLUMNS: Record<number, string> = {
  3: "sm:grid-cols-3",
  5: "md:grid-cols-5",
  6: "md:grid-cols-3 xl:grid-cols-6",
  7: "md:grid-cols-4 2xl:grid-cols-7",
};

/** Lays stat tiles out in equal columns. */
export function StatGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  const count = Children.toArray(children).length;
  return (
    <div className={cn("grid grid-cols-2 gap-4", STAT_COLUMNS[count] ?? "md:grid-cols-4", className)}>{children}</div>
  );
}

/** One figure. With `href` it opens the records behind it, with `onClick` it filters the page. */
export function StatTile({
  label,
  value,
  hint,
  tone = "slate",
  icon: Icon,
  href,
  onClick,
  active,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: Tone;
  icon?: LucideIcon;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  // The label and the figure sit on the rows of the grid around the tiles, so
  // they line up across a line of tiles even when one label needs two lines.
  const className = cn(
    "row-span-2 grid grid-rows-subgrid text-left bg-white border p-5 transition-colors focus-visible:outline-none focus-visible:border-luxury-gold",
    active ? "border-luxury-gold" : "border-gray-100",
    (href || onClick) && "hover:border-luxury-gold/60 cursor-pointer",
  );
  const content = (
    <>
      <span className="flex items-start justify-between gap-3 text-[10px] leading-4 uppercase tracking-widest font-medium text-gray-500">
        {label}
        {Icon && <Icon size={16} className="shrink-0 text-luxury-gold" aria-hidden="true" />}
      </span>
      <span className="min-w-0">
        <span className={cn("block text-3xl font-serif", VALUE_TONE[tone] ?? "text-slate-900")}>{value}</span>
        {hint && <span className="block text-xs text-gray-400 mt-1">{hint}</span>}
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={active} className={className}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

export function SectionCard({
  title,
  actions,
  children,
  className,
}: {
  title?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("bg-white border border-gray-100 p-6", className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between mb-5 gap-3">
          {title && <h3 className="text-[10px] uppercase tracking-widest font-medium text-gray-500">{title}</h3>}
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-center py-16 bg-white border border-dashed border-gray-200">
      <p className="text-gray-500 text-sm">{message}</p>
    </div>
  );
}
