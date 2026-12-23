import Link from "next/link";
import { cn } from "@/lib/utils/cn";

interface PaginationProps {
  page: number;
  totalPages: number;
  /** The address of a page number. */
  hrefFor: (page: number) => string;
}

const LINK_CLASS =
  "flex items-center justify-center min-w-10 h-10 px-3 border text-xs font-sans font-bold uppercase tracking-widest transition-colors";

/** Real links to every page, so visitors and search engines reach every listing. */
const Pagination = ({ page, totalPages, hrefFor }: PaginationProps) => {
  if (totalPages <= 1) return null;
  const numbers = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav aria-label="Pages" className="flex flex-wrap justify-center gap-2 py-12">
      {numbers.map((number) => (
        <Link
          key={number}
          href={hrefFor(number)}
          aria-label={`Page ${number}`}
          aria-current={number === page ? "page" : undefined}
          className={cn(
            LINK_CLASS,
            number === page
              ? "bg-dark text-white border-dark"
              : "bg-white text-slate-700 border-slate-200 hover:border-gold hover:text-gold",
          )}
        >
          {number}
        </Link>
      ))}
    </nav>
  );
};

export default Pagination;
