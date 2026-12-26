"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type React from "react";
import { useEffect, useId } from "react";
import { SelectBox } from "@/components/ui/SelectBox";
import { PAGE_SIZES, type Paging, usePagination } from "@/lib/usePagination";
import { cn } from "@/lib/utils/cn";
import { pageNumbers } from "@/lib/utils/pageNumbers";

const BUTTON_CLASS =
  "h-9 min-w-9 px-2 flex items-center justify-center border text-xs transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none";
const IDLE_CLASS = "border-gray-200 bg-white text-gray-600 hover:border-luxury-gold hover:text-luxury-gold";

/** Below every list of the panel: what is shown, how many rows a page has, and the pages. */
export function Pagination({ paging, total = 0 }: { paging: Paging; total?: number }) {
  const { page, pageSize, setPage, setPageSize } = paging;
  const sizeId = useId();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // The last page can disappear while it is open, e.g. when its only row was dealt with.
  useEffect(() => {
    if (total > 0 && page > totalPages) setPage(totalPages);
  }, [total, page, totalPages, setPage]);

  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 mt-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-gray-500">
        <p>
          Showing {Math.min(first, total)}–{Math.min(first + pageSize - 1, total)} of {total}
        </p>
        <div className="flex items-center gap-3">
          <label htmlFor={sizeId}>Rows per page</label>
          <SelectBox
            id={sizeId}
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="h-9 border border-gray-200 bg-white text-xs text-luxury-black focus:outline-none focus:border-luxury-gold transition-colors"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </SelectBox>
        </div>
      </div>

      {totalPages > 1 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className={cn(BUTTON_CLASS, IDLE_CLASS)}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>
          {pageNumbers(page, totalPages).map((number, index, all) =>
            number === null ? (
              <span key={`after-${all[index - 1]}`} className="px-1 text-xs text-gray-400">
                …
              </span>
            ) : (
              <button
                key={number}
                type="button"
                onClick={() => setPage(number)}
                aria-label={`Page ${number}`}
                aria-current={number === page ? "page" : undefined}
                className={cn(
                  BUTTON_CLASS,
                  number === page ? "border-luxury-black bg-luxury-black text-white" : IDLE_CLASS,
                )}
              >
                {number}
              </button>
            ),
          )}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
            className={cn(BUTTON_CLASS, IDLE_CLASS)}
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}

/**
 * A list that is already loaded in full, shown one page at a time. A short one
 * gets no controls. Give it a `key` when tabs share it, so each starts at page 1.
 */
export function PagedList<T>({ items, children }: { items: T[]; children: (shown: T[]) => React.ReactNode }) {
  const paging = usePagination();
  // A filter can shorten the list while a later page is open.
  const lastPage = Math.max(1, Math.ceil(items.length / paging.pageSize));
  const start = (Math.min(paging.page, lastPage) - 1) * paging.pageSize;
  return (
    <>
      {children(items.slice(start, start + paging.pageSize))}
      {items.length > PAGE_SIZES[0] && <Pagination paging={paging} total={items.length} />}
    </>
  );
}
