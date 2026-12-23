"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils/cn";

export type NavSection = { id: string; label: string; subsections?: NavSection[] };

/** Room left above a section for the sticky navigation bar. */
const HEADER_OFFSET = 120;

/** Side menu of a long text page: marks the section being read and scrolls to the one clicked. */
export default function SectionNav({
  sections,
  isAr,
  small = true,
}: {
  sections: NavSection[];
  isAr: boolean;
  small?: boolean;
}) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: 0 },
    );
    for (const section of document.querySelectorAll("section[id]")) observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const scrollTo = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const element = document.getElementById(id);
    if (!element) return;
    e.preventDefault();
    window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET, behavior: "smooth" });
    setActive(id);
  };

  return (
    <nav
      className={cn("relative", small ? "space-y-4" : "space-y-6", isAr ? "border-r" : "border-l", "border-slate-100")}
    >
      {sections.map(({ id, label, subsections }) => (
        <div key={id} className="relative">
          <a
            href={`#${id}`}
            onClick={(e) => scrollTo(e, id)}
            className={cn(
              "block font-sans transition-all duration-300 py-1",
              small ? "text-xs font-medium uppercase tracking-widest" : "text-[13px]",
              isAr ? "pr-6 text-right" : "pl-6 text-left",
              active === id ? "text-gold" : cn(small ? "text-slate-400" : "text-slate-500", "hover:text-gold"),
            )}
          >
            {label}
          </a>

          <div
            className={cn(
              "absolute top-0 bottom-0 w-0.5 bg-gold transition-all duration-500 transform",
              active === id ? "opacity-100 scale-y-100" : "opacity-0 scale-y-0",
              isAr ? "-right-px" : "-left-px",
            )}
          />

          {subsections && (
            <div className={cn("mt-3 space-y-3", isAr ? "mr-10" : "ml-10")}>
              {subsections.map((sub) => (
                <a
                  key={sub.id}
                  href={`#${sub.id}`}
                  onClick={(e) => scrollTo(e, sub.id)}
                  className={cn(
                    "block text-[10px] font-sans uppercase tracking-wider transition-colors",
                    active === sub.id ? "text-gold" : "text-slate-400 hover:text-gold",
                    isAr ? "text-right" : "text-left",
                  )}
                >
                  {sub.label}
                </a>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}
