import { useCallback, useState } from "react";

export const PAGE_SIZES = [10, 15, 20, 50];
const STORAGE_KEY = "mdb:rows-per-page";

/** The last chosen number of rows, so every list starts with it. */
const savedPageSize = () => {
  const saved = typeof window === "undefined" ? null : Number(window.localStorage.getItem(STORAGE_KEY));
  return PAGE_SIZES.find((size) => size === saved) ?? PAGE_SIZES[0];
};

/** The page and the number of rows of one list. */
export function usePagination() {
  const [page, setPage] = useState(1);
  const [pageSize, setSize] = useState(savedPageSize);

  const setPageSize = useCallback((size: number) => {
    window.localStorage.setItem(STORAGE_KEY, String(size));
    setSize(size);
    setPage(1);
  }, []);

  return { page, pageSize, setPage, setPageSize };
}

export type Paging = ReturnType<typeof usePagination>;
