import type { Locale } from "@/i18n/config";
import type { HomeDict } from "@/types/dictionary";
import LegalPage, { InfoLine } from "./LegalPage";
import {
  type BlockRenderers,
  BulletList,
  LegalBlocks,
  type LegalSection,
  Paragraphs,
  type TextList,
} from "./LegalText";

type TermsText = {
  hero: { title: string; subtitle: string };
  info: { lastUpdated: string; effectiveLocation: string };
  sections: LegalSection[];
};

const blockRenderers = (isAr: boolean): BlockRenderers => {
  const list = (items: string[], title?: string) => <BulletList isAr={isAr} list={items} title={title} />;
  const titledList = ({ title, list: items }: TextList) => list(items, title);
  const note = (text: string) => (
    <div className="bg-gold/5 border-l-2 border-gold p-4 mb-8 text-[12px] text-slate-600">{text}</div>
  );

  return {
    content: (text: string | string[]) => <Paragraphs text={text} />,
    description: (text: string) => <p className="text-slate-600 mb-6 text-[13px]">{text}</p>,
    list: (items: string[]) => list(items),
    responsibilities: titledList,
    qualifications: titledList,
    sellerWarrants: titledList,
    eligibleCategories: (items: string[]) => list(items, isAr ? "الفئات المؤهلة" : "Eligible Categories"),
    prohibitedListings: (items: string[]) => list(items, isAr ? "القوائم المحظورة" : "Prohibited Listings"),
    usageContexts: (items: string[]) => list(items, isAr ? "سياقات الاستخدام" : "Usage Contexts"),
    privateOwnersNote: note,
    accuracyNote: note,
    minimumPriceThresholds: (prices: Record<string, string>) => (
      <div className="mb-8">
        <h4 className="text-slate-900 font-medium mb-4 text-sm">
          {isAr ? "الحد الأدنى للسعر:" : "Minimum Price Thresholds:"}
        </h4>
        <ul className={`space-y-4 ${isAr ? "mr-4" : "ml-4"}`}>
          {Object.entries(prices).map(([category, price]) => (
            <li key={category} className="flex gap-3 text-slate-500 text-[13px] leading-relaxed">
              <span className="text-gold mt-2 h-1 w-1 rounded-full bg-gold shrink-0" />
              <span>
                <strong className="text-slate-900">{category}:</strong> {price}
              </span>
            </li>
          ))}
        </ul>
      </div>
    ),
    details: (details: Record<string, string>) => (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {Object.entries(details).map(([label, value]) => (
          <div key={label} className="space-y-1">
            <span className="text-[10px] uppercase tracking-widest text-slate-400 block">{label}</span>
            <span className="text-slate-900 font-medium text-sm">{value}</span>
          </div>
        ))}
      </div>
    ),
    slogan: (text: string) => <p className="text-gold font-canela text-xl mt-12">{text}</p>,
    compliance: (text: string) => <p className="mb-6 flex items-center gap-2">{text}</p>,
  };
};

/** Terms of Use and Business Terms. */
export default function TermsPage({
  home,
  locale,
  text,
  hero,
}: {
  home: HomeDict;
  locale: Locale;
  text: TermsText;
  hero: { backgroundImage: string; imageAlt: string };
}) {
  const isAr = locale === "ar";
  const renderers = blockRenderers(isAr);
  const align = isAr ? "text-right" : "text-left";
  const body = `text-slate-500 font-sans text-[13px] leading-[1.8] max-w-3xl ${isAr ? "text-right mr-auto" : "text-left ml-0"}`;

  return (
    <LegalPage
      home={home}
      locale={locale}
      hero={{ ...hero, title: text.hero.title, subtitle: text.hero.subtitle }}
      nav={{
        sections: text.sections.map(({ id, number, title, subsections }) => ({
          id,
          label: `${number}. ${title}`,
          subsections: subsections?.map((sub) => ({ id: sub.id, label: `${sub.number} ${sub.title}` })),
        })),
      }}
    >
      <div className={`mb-12 space-y-2 ${align}`}>
        <InfoLine label={isAr ? "آخر تحديث:" : "Last Updated:"} value={text.info.lastUpdated} />
        <InfoLine label={isAr ? "موقع السريان:" : "Effective Location:"} value={text.info.effectiveLocation} />
      </div>

      <div className="space-y-24">
        {text.sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-32">
            <h2 className={`font-canela text-slate-900 mb-8 border-b font-medium border-slate-200 pb-6 ${align}`}>
              <span className={`font-serif text-2xl ${isAr ? "ml-4 mr-0" : "mr-4"}`}>{section.number}.</span>
              <span className="text-3xl">{section.title}</span>
            </h2>
            <div className={body}>
              <LegalBlocks section={section} renderers={renderers} />
            </div>

            {section.subsections && (
              <div className={`space-y-16 mt-16 ${isAr ? "mr-0" : "ml-0"}`}>
                {section.subsections.map((sub) => (
                  <div key={sub.id} id={sub.id} className="scroll-mt-32">
                    <h3
                      className={`text-xl md:text-2xl font-canela text-slate-800 mb-6 flex items-baseline gap-4 ${isAr ? "flex-row-reverse text-right" : "text-left"}`}
                    >
                      <span className="text-lg">{sub.number}</span>
                      {sub.title}
                    </h3>
                    <div className={body}>
                      <LegalBlocks section={sub} renderers={renderers} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </LegalPage>
  );
}
