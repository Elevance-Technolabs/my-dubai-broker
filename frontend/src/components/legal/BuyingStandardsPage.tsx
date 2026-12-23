import type { Locale } from "@/i18n/config";
import type { BuyingStandardsDict, HomeDict } from "@/types/dictionary";
import LegalPage, { InfoLine } from "./LegalPage";
import { type BlockRenderers, BulletList, LegalBlocks, type LegalSection, Paragraphs } from "./LegalText";

const TEXT_SIZE = "text-[15px] xl:text-[16px]";
const SECURITY_EMAIL = "security@mydubaibroker.com";
const EMAIL_LABELS = ["email", "البريد الإلكتروني"];

const blockRenderers = (isAr: boolean): BlockRenderers => {
  const note = (text: string) => <p className={`text-slate-500 mt-6 ${TEXT_SIZE}`}>{text}</p>;

  return {
    content: (text: string | string[]) => <Paragraphs text={text} />,
    description: (text: string) => <p className={`text-slate-600 mb-6 italic ${TEXT_SIZE}`}>{text}</p>,
    list: (items: string[]) => <BulletList isAr={isAr} list={items} itemClassName={TEXT_SIZE} dotClassName="mt-2" />,
    accuracyNote: note,
    securityNote: (text: string) => {
      const [before, after] = text.split(SECURITY_EMAIL);
      return (
        <p className={`text-slate-500 mt-6 ${TEXT_SIZE}`}>
          {before}
          <span className="text-gold">{SECURITY_EMAIL}</span>
          {after}
        </p>
      );
    },
    note: (text: string) => <p className="text-slate-500 mt-4">{text}</p>,
    details: (details: Record<string, string>) => (
      <div className="mt-8 bg-slate-50 p-8 rounded-sm space-y-4">
        {Object.entries(details).map(([label, value]) => (
          <div key={label} className="flex gap-4 items-center">
            <span className={`text-slate-900 font-semibold text-sm min-w-[80px] ${isAr ? "text-right" : "text-left"}`}>
              {label}:
            </span>
            <span className={`text-sm ${EMAIL_LABELS.includes(label.toLowerCase()) ? "text-gold" : "text-slate-500"}`}>
              {value}
            </span>
          </div>
        ))}
      </div>
    ),
  };
};

export default function BuyingStandardsPage({
  home,
  locale,
  text,
}: {
  home: HomeDict;
  locale: Locale;
  text: BuyingStandardsDict;
}) {
  const isAr = locale === "ar";
  const renderers = blockRenderers(isAr);
  const sections: LegalSection[] = text.sections;
  const align = isAr ? "text-right" : "text-left";
  const body = `text-slate-500 font-sans ${TEXT_SIZE} leading-[1.8] max-w-4xl`;

  return (
    <LegalPage
      home={home}
      locale={locale}
      hero={{
        title: text.hero.title,
        backgroundImage: "https://images.unsplash.com/photo-1561715276-a2d087060f1d?q=80&w=1170&auto=format&fit=crop",
        imageAlt: "Verified Buying Standards",
        titleClasses: "not-italic",
      }}
      nav={{ sections: sections.map(({ id, title, sidebarTitle }) => ({ id, label: sidebarTitle ?? title })) }}
    >
      <div
        className={`mb-12 p-6 border-gold bg-slate-50 inline-block w-full ${isAr ? "text-right border-r-4" : "text-left border-l-4"}`}
      >
        <InfoLine className="mb-2" label={isAr ? "آخر تحديث:" : "Last Updated:"} value={text.info.lastUpdated} />
        <InfoLine label={isAr ? "المعيار:" : "Standard:"} value={text.info.standard} />
      </div>

      <div className="space-y-5">
        {sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-32">
            {section.title && (
              <h2
                className={`font-canela text-slate-900 mb-6 border-b font-medium border-slate-200 pb-3 text-3xl ${align}`}
              >
                {section.title}
              </h2>
            )}
            <div className={`${body} ${isAr ? "text-right mr-auto" : "text-left ml-0 gap-6 flex flex-col"}`}>
              <LegalBlocks section={section} renderers={renderers} />
            </div>

            {section.subsections && (
              <div className={`space-y-10 mt-4 ${isAr ? "mr-0" : "ml-0"}`}>
                {section.subsections.map((sub) => (
                  <div key={sub.id} id={sub.id} className="scroll-mt-32">
                    <h3
                      className={`text-base font-semibold font-sans text-slate-800 mb-6 flex items-baseline gap-4 ${isAr ? "flex-row-reverse text-right" : "text-left"}`}
                    >
                      <span className="text-base">{sub.number}.</span>
                      {sub.title}
                    </h3>
                    <div className={`${body} ${isAr ? "text-right mr-auto" : "text-left ml-0"}`}>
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
