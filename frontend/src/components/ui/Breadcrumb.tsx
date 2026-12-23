import Link from "next/link";
import { type Locale, localePath } from "@/i18n/config";
import { breadcrumbData, type Crumb } from "@/lib/structuredData";
import { cn } from "@/lib/utils/cn";
import JsonLd from "../seo/JsonLd";

interface BreadcrumbProps {
  /** The steps after Home; the last one is the page itself. */
  steps: Crumb[];
  locale: Locale;
  className?: string;
}

const Breadcrumb = ({ steps, locale, className }: BreadcrumbProps) => {
  const all: Crumb[] = [{ name: "Home", path: "/" }, ...steps];

  return (
    <nav aria-label="breadcrumb" className={cn("w-full py-4", className)}>
      <JsonLd data={breadcrumbData(all, locale)} />
      <ol className="flex flex-wrap items-center gap-3 text-xs! md:text-base font-sans text-slate-500">
        {all.map(({ name, path }, index) => (
          <li key={path} className="flex items-center gap-3">
            {index > 0 && "/"}
            {index === all.length - 1 ? (
              <span className="font-normal text-slate-900 truncate max-w-[200px]" aria-current="page">
                {name}
              </span>
            ) : (
              <Link href={localePath(locale, path)} className="hover:text-gold transition-colors duration-200">
                {name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
