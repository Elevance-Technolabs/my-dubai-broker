"use client";

import type React from "react";
import { cn } from "@/lib/utils/cn";

/** Form field label in the site's style: small, uppercase, widely spaced. */
export function FieldLabel({
  children,
  required,
  optional,
  htmlFor,
}: {
  children: React.ReactNode;
  required?: boolean;
  optional?: string | boolean;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-[10px] uppercase tracking-widest text-gray-500 mb-2">
      {children}
      {required && <span className="text-red-500"> *</span>}
      {optional && (
        <span className="normal-case tracking-normal text-gray-400">
          {" "}
          ({optional === true ? "optional" : optional})
        </span>
      )}
    </label>
  );
}

/** Input, select and textarea styling shared by every admin form. */
export const inputClass = (hasError?: boolean) =>
  cn(
    "w-full px-4 py-3 border text-sm bg-white text-luxury-black placeholder:text-gray-300 focus:outline-none focus:border-luxury-gold transition-colors disabled:bg-gray-50 disabled:text-gray-400",
    hasError ? "border-red-400 bg-red-50" : "border-gray-200",
  );

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="text-xs text-red-500 mt-1.5">{message}</p>;
}
