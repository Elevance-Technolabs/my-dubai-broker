"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales } from "@/i18n/config";
import { cn } from "@/lib/utils/cn";

interface BreadcrumbProps {
  /** Labels to show instead of an address part. */
  customTitles?: Record<string, string>;
  className?: string;
}

/** Address parts that have no page of their own: the page to open instead, or null for plain text. */
const PARENT_PAGES: Record<string, string | null> = { article: "/the-view", "all-listings": null };

const Breadcrumb = ({ customTitles = {}, className }: BreadcrumbProps) => {
  const pathname = usePathname();

  const parts = pathname.split("/").filter(Boolean);
  // The language is part of every address but not a step of its own.
  const locale = locales.find((value) => value === parts[0]);
  const prefix = locale ? `/${locale}` : "";
  const steps = locale ? parts.slice(1) : parts;
  if (steps.length === 0) return null;

  const breadcrumbs = steps.map((segment, index) => {
    const path = `/${steps.slice(0, index + 1).join("/")}`;
    const parent = segment in PARENT_PAGES ? PARENT_PAGES[segment] : path;
    const label = customTitles[segment] || segment.replace(/-/g, " ");
    return {
      path,
      href: parent && prefix + parent,
      label: label.charAt(0).toUpperCase() + label.slice(1),
      isLast: index === steps.length - 1,
    };
  });

  return (
    <nav aria-label="breadcrumb" className={cn("w-full py-4", className)}>
      <ol className="flex flex-wrap items-center gap-3 text-xs! md:text-base font-sans text-slate-500">
        {/* Home Root Link */}
        <li className="flex items-center hover:text-gold transition-colors duration-200">
          <Link href={prefix || "/"}>
            <span>Home</span>
          </Link>
        </li>

        {breadcrumbs.map((item) => (
          <li key={item.path} className="flex items-center gap-3">
            /
            {item.isLast ? (
              <span className="font-normal text-slate-900 truncate max-w-[200px]" aria-current="page">
                {item.label}
              </span>
            ) : !item.href ? (
              <span className="capitalize">{item.label}</span>
            ) : (
              <Link href={item.href} className="hover:text-gold transition-colors duration-200 capitalize">
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
