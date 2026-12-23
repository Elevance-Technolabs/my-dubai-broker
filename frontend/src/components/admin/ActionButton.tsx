"use client";

import type React from "react";
import { InlineSpinner } from "@/components/admin/Spinner";
import { cn } from "@/lib/utils/cn";

/**
 * Button in the site's style (square, uppercase, widely spaced): the admin
 * counterpart of components/ui/Button, sized for tables and dialogs.
 */
/** Link styled like an ActionButton (for navigation; never nest a button in a link). */
export const actionLinkClass = (tone: "outline" | "dark" = "outline", size: "sm" | "md" = "sm") =>
  cn(
    "inline-flex items-center justify-center gap-2 border font-satoshi font-medium uppercase tracking-[0.15em] whitespace-nowrap transition-all duration-300",
    size === "md" ? "h-11 px-7 text-[11px]" : "h-9 px-4 text-[10px]",
    tone === "dark"
      ? "bg-luxury-black border-luxury-black text-white hover:bg-slate-800 hover:border-slate-800"
      : "bg-white border-gray-200 text-luxury-black hover:border-luxury-gold hover:text-luxury-gold",
  );

export function ActionButton({
  children,
  onClick,
  tone = "outline",
  size = "sm",
  disabled,
  loading,
  className,
  title,
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent) => void;
  tone?: "outline" | "dark" | "danger" | "dangerSolid" | "success" | "gold";
  size?: "sm" | "md";
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  title?: string;
  type?: "button" | "submit";
}) {
  const tones = {
    outline: "bg-white border-gray-200 text-luxury-black hover:border-luxury-gold hover:text-luxury-gold",
    dark: "bg-luxury-black border-luxury-black text-white hover:bg-slate-800 hover:border-slate-800",
    gold: "bg-luxury-gold border-luxury-gold text-white hover:bg-gold-hover hover:border-gold-hover",
    success: "bg-luxury-gold border-luxury-gold text-white hover:bg-gold-hover hover:border-gold-hover",
    danger: "bg-white border-rose-200 text-rose-600 hover:bg-rose-600 hover:border-rose-600 hover:text-white",
    dangerSolid: "bg-rose-600 border-rose-600 text-white hover:bg-rose-700 hover:border-rose-700",
  };
  const sizes = {
    sm: "h-9 px-4 text-[10px]",
    md: "h-11 px-7 text-[11px]",
  };
  return (
    <button
      type={type}
      title={title}
      disabled={disabled || loading}
      onClick={onClick}
      className={cn(
        "inline-flex items-center justify-center gap-2 border font-satoshi font-medium uppercase tracking-[0.15em] whitespace-nowrap transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        sizes[size],
        tones[tone],
        className,
      )}
    >
      {loading && <InlineSpinner />}
      {children}
    </button>
  );
}
