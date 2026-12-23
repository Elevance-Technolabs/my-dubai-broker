"use client";

import type React from "react";
import { cn } from "@/lib/utils/cn";
import { humanize } from "@/lib/utils/format";

const TONES = {
  slate: "bg-slate-100 text-slate-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-rose-50 text-rose-700",
  blue: "bg-blue-50 text-blue-700",
  gold: "bg-gold/10 text-[#8a6d1e]",
} as const;

export type Tone = keyof typeof TONES;

export function Pill({
  children,
  tone = "slate",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-1 text-[10px] font-medium uppercase tracking-widest whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  APPROVED: "green",
  LIVE: "green",
  VALID: "green",
  WON: "green",
  SUBMITTED: "blue",
  PENDING_REVIEW: "amber",
  UNDER_REVIEW: "amber",
  UPLOADED: "blue",
  CHANGES_REQUIRED: "amber",
  EXPIRING: "amber",
  SCHEDULED: "blue",
  PAUSED: "slate",
  DRAFT: "slate",
  UNPUBLISHED: "slate",
  DELETED: "red",
  SOLD_OUT: "gold",
  REJECTED: "red",
  SUSPENDED: "red",
  EXPIRED: "red",
  MISSING: "red",
  LOST: "red",
  NEW: "blue",
};

export function StatusPill({ status, label }: { status?: string | null; label?: string }) {
  if (!status) return <span className="text-slate-400">—</span>;
  return <Pill tone={STATUS_TONES[status] ?? "slate"}>{label ?? humanize(status)}</Pill>;
}
