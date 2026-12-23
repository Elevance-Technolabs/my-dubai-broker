import { Fragment, type ReactNode } from "react";

export type TextList = { title?: string; list: string[] };

/** A numbered section of a legal text; the texts are in i18n/locales. */
export type LegalSection = {
  id: string;
  number: string;
  title: string;
  sidebarTitle?: string;
  subsections?: LegalSection[];
  [block: string]: unknown;
};

export type BlockRenderers = Record<string, (value: never) => ReactNode>;

/** Shows a section's text blocks in the order they were written; each block has its own renderer. */
export function LegalBlocks({ section, renderers }: { section: LegalSection; renderers: BlockRenderers }) {
  return Object.entries(section).map(([key, value]) => {
    const render = renderers[key] as ((value: unknown) => ReactNode) | undefined;
    return render ? <Fragment key={key}>{render(value)}</Fragment> : null;
  });
}

export function Paragraphs({ text }: { text: string | string[] }) {
  return (
    <div className="whitespace-pre-line">
      {(Array.isArray(text) ? text : [text]).map((paragraph) => (
        <p key={paragraph} className="mb-4">
          {paragraph}
        </p>
      ))}
    </div>
  );
}

export function BulletList({
  title,
  list,
  isAr,
  itemClassName = "text-[13px]",
  dotClassName = "mt-1.5",
}: TextList & { isAr: boolean; itemClassName?: string; dotClassName?: string }) {
  return (
    <div className="mb-8">
      {title && <h4 className="text-slate-900 font-medium mb-3 text-sm">{title}</h4>}
      <ul className={`space-y-3 ${isAr ? "mr-4" : "ml-4"}`}>
        {list.map((item) => (
          <li key={item} className={`flex gap-3 text-slate-500 leading-relaxed ${itemClassName}`}>
            <span className={`text-gold h-1 w-1 rounded-full bg-gold shrink-0 ${dotClassName}`} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
