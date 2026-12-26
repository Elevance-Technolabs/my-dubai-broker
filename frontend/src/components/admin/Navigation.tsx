"use client";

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
