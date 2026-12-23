"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type React from "react";

/** Return link shown above a page that was opened from another page (e.g. an Overview card). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 mb-6 text-[10px] uppercase tracking-widest text-gray-400 hover:text-luxury-gold transition-colors"
    >
      <ArrowLeft size={12} className="rtl:rotate-180" aria-hidden="true" />
      {label}
    </Link>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  /** Shows a return link above the title. */
  back?: { href: string; label: string } | null;
}) {
  return (
    <>
      {back && <BackLink href={back.href} label={back.label} />}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div>
          <h1 className="text-4xl font-serif text-luxury-black mb-2">{title}</h1>
          {subtitle && <p className="text-gray-400 font-light text-sm tracking-wide">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </>
  );
}

/** The return link for a page opened from the Super Admin Overview (?from=overview). */
export const overviewBack = (params: { get: (key: string) => string | null } | null) =>
  params?.get("from") === "overview" ? { href: "/admin", label: "Return to overview" } : null;
