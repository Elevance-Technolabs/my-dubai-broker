"use client";

import type React from "react";
import type { Tone } from "@/components/admin/Pill";
import { cn } from "@/lib/utils/cn";

export function StatTile({
  label,
  value,
  hint,
  tone = "slate",
  onClick,
  active,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: Tone;
  onClick?: () => void;
  active?: boolean;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={cn(
        "text-left bg-white border p-6 transition-colors",
        active ? "border-luxury-gold" : "border-gray-100",
        onClick && "hover:border-luxury-gold/60 cursor-pointer",
      )}
    >
      <p className="text-[10px] uppercase tracking-widest font-medium text-gray-500 mb-3">{label}</p>
      <p
        className={cn(
          "text-3xl font-serif",
          tone === "red"
            ? "text-rose-600"
            : tone === "amber"
              ? "text-amber-600"
              : tone === "green"
                ? "text-emerald-600"
                : "text-slate-900",
        )}
      >
        {value}
      </p>
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </Tag>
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
