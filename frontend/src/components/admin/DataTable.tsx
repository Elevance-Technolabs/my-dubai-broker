import type React from "react";
import { cn } from "@/lib/utils/cn";

/** Room for each column on a small screen; the cap keeps the widest table inside a laptop page. */
const COLUMN_WIDTH = 120;
const MAX_MIN_WIDTH = 840;

type Column = string | { label: string; align: "right" };

/**
 * The panel's table. The cells are compact and long text wraps, so every
 * column fits beside the sidebar on a laptop; only tablets and phones scroll
 * inside the box. The spacing is set here, not on the cells, and a cell can
 * adapt to the width of the box with a container query (`@max-…:`).
 */
export function DataTable({
  columns,
  children,
  className,
}: {
  columns: Column[];
  /** The rows (`<tr>`). */
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("@container bg-white border border-gray-100 overflow-x-auto", className)}>
      <table
        style={{ minWidth: Math.min(columns.length * COLUMN_WIDTH, MAX_MIN_WIDTH) }}
        className="w-full text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_th]:px-3 [&_th]:py-3 @max-[1000px]:[&_td]:px-2 @max-[1000px]:[&_th]:px-2"
      >
        <thead>
          <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest text-slate-500">
            {columns.map((column) => {
              const { label, align } = typeof column === "string" ? { label: column, align: "left" } : column;
              return (
                <th key={label} className={cn("font-medium", align === "right" && "text-right")}>
                  {label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">{children}</tbody>
      </table>
    </div>
  );
}
