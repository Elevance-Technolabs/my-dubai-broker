import type { ReactNode } from "react";
import SectionWrapper from "@/components/layout/SectionWrapper";
import Newsletter from "@/components/newsletter/Newsletter";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/cn";
import type { HomeDict, PrivacyDict } from "@/types/dictionary";
import LegalPage, { InfoLine } from "./LegalPage";

/** Bullets whose lead words are written as **bold**. */
function Bullets({ list, isAr }: { list: string[]; isAr: boolean }) {
  return (
    <ul className={`space-y-4 ${isAr ? "mr-6" : "ml-6"}`}>
      {list.map((item) => {
        const [, bold, ...rest] = item.split("**");
        return (
          <li key={item} className="flex gap-4 items-start">
            <span className="text-slate-900 mt-2.5 h-1 w-1 rounded-full bg-slate-900 shrink-0" />
            <span className="text-sm md:text-base">
              {bold === undefined ? (
                item
              ) : (
                <>
                  <span className="font-bold text-slate-900">{bold}</span>
                  {rest.join("")}
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Section({
  id,
  title,
  isAr,
  bodyClassName,
  children,
}: {
  id: string;
  title: string;
  isAr: boolean;
  bodyClassName: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("scroll-mt-32", id === "contact" && "pb-20")}>
      <h2
        className={cn(
          "text-3xl md:text-4xl font-canela text-slate-900 mb-8 border-b border-slate-100 pb-6",
          isAr && "text-right",
        )}
      >
        {title}
      </h2>
      <div className={cn("text-slate-500 font-sans", bodyClassName, isAr && "text-right")}>{children}</div>
    </section>
  );
}

const PROSE = "space-y-6 text-[13px] md:text-base leading-relaxed";
const LIST = "space-y-8";
const LABEL = "font-bold text-slate-900 block mb-2 uppercase text-[11px] tracking-wider";

export default function PrivacyPage({ home, locale, text }: { home: HomeDict; locale: Locale; text: PrivacyDict }) {
  const isAr = locale === "ar";
  const { header, privacyPolicy: p } = text;

  return (
    <LegalPage
      home={home}
      locale={locale}
      hero={{
        title: isAr ? "سياسة الخصوصية" : "Privacy Policy",
        subtitle: isAr ? "آخر تحديث: 2026" : "Last updated: January 12, 2026",
        backgroundImage: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=1920&auto=format&fit=crop",
        imageAlt: "Privacy Policy",
      }}
      nav={{
        small: false,
        sections: [
          { id: "introduction", label: p.introduction.sidebarTitle },
          { id: "definitions", label: p.definitions.sidebarTitle },
          { id: "purposes", label: p.purposesOfProcessing.sidebarTitle },
          { id: "legal-bases", label: p.legalBases.sidebarTitle },
          { id: "data-categories", label: p.dataCategories.sidebarTitle },
          { id: "transfers", label: p.internationalTransfers.sidebarTitle },
          { id: "retention", label: p.dataRetention.sidebarTitle },
          { id: "rights", label: p.yourRights.sidebarTitle },
          { id: "contact", label: p.contactInformation.sidebarTitle },
        ],
      }}
      afterContent={
        <SectionWrapper bg="bg-bg-light">
          <Newsletter t={home} />
        </SectionWrapper>
      }
    >
      <div className="bg-slate-50/50 p-8 mb-16 border-l-2 border-gold/30">
        <InfoLine {...header.lastUpdated} className={cn("mb-2", isAr && "text-right")} />
        <InfoLine {...header.controller} className={cn(isAr && "text-right")} />
      </div>

      <div className="space-y-24">
        <Section id="introduction" title={p.introduction.title} isAr={isAr} bodyClassName={PROSE}>
          <p className="whitespace-pre-line">{p.introduction.scope}</p>
          <p className="whitespace-pre-line">{p.introduction.commitment}</p>
        </Section>

        <Section id="definitions" title={p.definitions.title} isAr={isAr} bodyClassName={PROSE}>
          <p className="font-bold text-slate-900 text-lg mt-8 mb-2">{p.definitions.personalDataLabel}</p>
          <p className="text-slate-500 mb-8">{p.definitions.personalDataDefinition}</p>

          <div className="mt-12">
            <h3 className="font-bold text-slate-900 mb-4">{p.definitions.controllerDetailsLabel}</h3>
            <div className="space-y-1 text-sm text-slate-500">
              <p className="font-bold text-slate-900 text-base">{p.definitions.controllerName}</p>
              <p>{p.definitions.location}</p>
              <div className="flex gap-2 mt-2">
                <span>{p.definitions.emailLabel}</span>
                <a href={`mailto:${p.definitions.email}`} className="text-gold hover:text-gold-hover">
                  {p.definitions.email}
                </a>
              </div>
            </div>
          </div>
        </Section>

        <Section id="purposes" title={p.purposesOfProcessing.title} isAr={isAr} bodyClassName="">
          <p className="text-sm md:text-base mb-12">{p.purposesOfProcessing.overview}</p>
          <div className="space-y-20">
            {p.purposesOfProcessing.categories.map((category) => (
              <div key={category.id} className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-canela text-slate-800 border-b border-slate-50 pb-4">
                  {category.title}
                </h3>
                <div className="space-y-10">
                  {category.activities.map((activity) => (
                    <div key={activity.title} className="space-y-3">
                      <h4 className="font-bold text-slate-900 text-base md:text-lg">{activity.title}</h4>
                      <p className="text-slate-500 text-sm md:text-base leading-relaxed">
                        <span className="font-bold text-slate-900">{isAr ? "الغرض:" : "Purpose:"}</span>{" "}
                        {activity.purpose}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section id="legal-bases" title={p.legalBases.title} isAr={isAr} bodyClassName={LIST}>
          <p className="text-sm md:text-base">{p.legalBases.overview}</p>
          <Bullets list={p.legalBases.list} isAr={isAr} />
        </Section>

        <Section id="data-categories" title={p.dataCategories.title} isAr={isAr} bodyClassName={LIST}>
          <Bullets list={p.dataCategories.list} isAr={isAr} />
        </Section>

        <Section id="transfers" title={p.internationalTransfers.title} isAr={isAr} bodyClassName={PROSE}>
          <p>{p.internationalTransfers.policy}</p>
          <p>{p.internationalTransfers.safeguards}</p>
        </Section>

        <Section id="retention" title={p.dataRetention.title} isAr={isAr} bodyClassName={LIST}>
          <p className="text-sm md:text-base">{p.dataRetention.overview}</p>
          <Bullets list={p.dataRetention.list} isAr={isAr} />
        </Section>

        <Section id="rights" title={p.yourRights.title} isAr={isAr} bodyClassName={LIST}>
          <p className="text-sm md:text-base">{p.yourRights.context}</p>
          <Bullets list={p.yourRights.rightsList} isAr={isAr} />
        </Section>

        <Section id="contact" title={p.contactInformation.title} isAr={isAr} bodyClassName="space-y-8 text-slate-600">
          <p className="text-sm md:text-base leading-relaxed">{p.contactInformation.instruction}</p>
          <div className="bg-slate-50 p-8 space-y-6">
            <div>
              <span className={LABEL}>{isAr ? "البريد الإلكتروني" : "Email"}</span>
              <a
                href={`mailto:${p.contactInformation.email}`}
                className="text-gold hover:text-gold-hover transition-colors font-medium"
              >
                {p.contactInformation.email}
              </a>
            </div>
            <div>
              <span className={LABEL}>{isAr ? "العنوان" : "Address"}</span>
              <div className="space-y-1 text-slate-600 text-sm md:text-base">
                <p className="font-bold text-slate-900">{p.contactInformation.address.title}</p>
                <p>{p.contactInformation.address.company}</p>
                <p>{p.contactInformation.address.location}</p>
                <p>{p.contactInformation.address.city}</p>
              </div>
            </div>
          </div>
        </Section>
      </div>
    </LegalPage>
  );
}
