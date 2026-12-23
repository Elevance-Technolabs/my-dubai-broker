"use client";

import { cn } from "@/lib/utils/cn";

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="w-8 h-8 border-2 border-gold border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

/** Small inline spinner for buttons and inline saves. */
export function InlineSpinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin",
        className,
      )}
    />
  );
}
