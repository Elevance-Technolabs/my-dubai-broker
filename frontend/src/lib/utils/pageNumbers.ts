/** The page numbers to offer: first, last and those around the current one; null is a gap. */
export const pageNumbers = (page: number, totalPages: number): (number | null)[] => {
  const shown = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (number) => number === 1 || number === totalPages || Math.abs(number - page) <= 1,
  );
  return shown.flatMap((number, index) => {
    const skipped = number - (shown[index - 1] ?? 0) - 1;
    if (skipped === 1) return [number - 1, number];
    return skipped > 1 ? [null, number] : [number];
  });
};
