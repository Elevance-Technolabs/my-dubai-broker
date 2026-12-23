import type { ComponentProps, ReactNode } from "react";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/cn";
import type { HomeDict } from "@/types/dictionary";
import SectionNav from "./SectionNav";

/** Layout of the terms, standards and privacy pages: hero, side menu and text. */
export default function LegalPage({
  home,
  locale,
  hero,
  nav,
  children,
  afterContent,
}: {
  home: HomeDict;
  locale: Locale;
  hero: ComponentProps<typeof PageHero>;
  nav: Omit<ComponentProps<typeof SectionNav>, "isAr">;
  children: ReactNode;
  afterContent?: ReactNode;
}) {
  const isAr = locale === "ar";
  return (
    <main className="bg-white min-h-screen">
      <Navbar t={home} locale={locale} />
      <PageHero {...hero} />

      <div className="page-container py-20">
        <div className={cn("flex flex-col lg:flex-row gap-16 lg:gap-24", isAr && "lg:flex-row-reverse")}>
          <aside className="w-full lg:w-1/4 lg:sticky lg:top-32 h-fit">
            <SectionNav {...nav} isAr={isAr} />
          </aside>
          <div className="w-full lg:w-3/4">{children}</div>
        </div>
      </div>

      {afterContent}
      <Footer t={home} />
    </main>
  );
}

/** "Last Updated: 12 January 2026" lines at the top of a legal text. */
export function InfoLine({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <p className={cn("text-[11px] font-sans uppercase tracking-[0.2em] text-slate-400", className)}>
      <span className="font-bold text-slate-900">{label}</span> {value}
    </p>
  );
}
