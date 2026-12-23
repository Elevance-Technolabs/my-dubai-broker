import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import SectionHeading from "../ui/SectionHeading";

type LinkColumn = { title: string; items: string[] };

/** Titled columns of search ideas under a category; each opens that category's listings. */
export default function CategoryLinks({
  type,
  heading,
  columns,
  noDivider,
  gridClassName = "sm:grid-cols-2 md:grid-cols-3",
  titleClassName = "text-[11px] text-[#1A1A1A] mb-8",
  linkClassName = "text-[#8E8E8E] text-xs",
}: {
  type: string;
  heading: ReactNode;
  columns: LinkColumn[];
  noDivider?: boolean;
  gridClassName?: string;
  titleClassName?: string;
  linkClassName?: string;
}) {
  return (
    <section className="py-20 bg-white">
      <div className="mb-12">
        <SectionHeading title={heading} align="left" noDivider={noDivider} />
      </div>

      <div className={cn("grid grid-cols-1 gap-12 md:gap-8", gridClassName)}>
        {columns.map((column) => (
          <div key={column.title}>
            <h4 className={cn("font-sans font-semibold uppercase tracking-widest", titleClassName)}>{column.title}</h4>
            <ul className="space-y-4">
              {column.items.map((item) => (
                <li key={item}>
                  <Link
                    href={`/all-listings/${type}`}
                    className={cn("font-sans hover:text-gold transition-colors duration-300", linkClassName)}
                  >
                    {item}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
