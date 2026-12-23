"use client";

import { HelpCircle, type LucideIcon, Mail, Phone } from "lucide-react";
import Link from "next/link";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import SectionWrapper from "@/components/layout/SectionWrapper";
import Newsletter from "@/components/newsletter/Newsletter";
import { COMPANY } from "@/core/company";
import { type Locale, localePath } from "@/i18n/config";
import type { HomeDict, SupportDict } from "@/types/dictionary";

interface SupportContentProps {
  t: {
    home: HomeDict;
    support: SupportDict;
  };
  locale: Locale;
}

const SupportCard = ({
  title,
  description,
  buttonText,
  phone,
  icon: Icon,
  href,
}: {
  title: string;
  description: string;
  buttonText?: string;
  phone?: string;
  icon: LucideIcon;
  href?: string;
}) => {
  return (
    <div className="bg-white p-12 md:p-16 border border-slate-100 hover:border-gold/20 transition-all duration-500 hover:shadow-2xl hover:shadow-slate-100 flex flex-col items-center text-center h-full group">
      <div className="w-16 h-16 bg-white flex items-center justify-center mb-8 transition-transform duration-500 group-hover:scale-110">
        <Icon className="w-12 h-12 text-gold stroke-[1.25px]" />
      </div>

      <h2 className="text-2xl font-canela text-slate-900 mb-6 uppercase tracking-wider">{title}</h2>

      <p className="text-slate-500 font-sans leading-relaxed text-[15px] md:text-base mb-10 max-w-xs">{description}</p>

      {buttonText && href && (
        <Link
          href={href}
          className="mt-auto px-8 py-4 border border-slate-200 text-[11px] font-bold tracking-[0.2em] text-slate-500 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all duration-300"
        >
          {buttonText}
        </Link>
      )}

      {phone && (
        <div className="mt-auto px-10 py-4 border border-slate-200 text-[13px] font-medium tracking-widest text-slate-500 group-hover:bg-slate-50 transition-all duration-300">
          {phone}
        </div>
      )}
    </div>
  );
};

export default function SupportContent({ t, locale }: SupportContentProps) {
  return (
    <main className="bg-white min-h-screen">
      <Navbar t={t.home} locale={locale} />

      <PageHero
        title={t.support.hero.title}
        subtitle={t.support.hero.subtitle}
        backgroundImage="https://images.unsplash.com/photo-1497215728101-856f4ea42174?q=80&w=1920&auto=format&fit=crop"
        imageAlt="Support Center"
      />

      <div className="page-container py-24 md:py-32">
        <div className={`grid grid-cols-1 gap-8 ${COMPANY.phone ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {/* FAQ Card */}
          <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <SupportCard
              title={t.support.cards.faq.title}
              description={t.support.cards.faq.description}
              buttonText={t.support.cards.faq.button}
              icon={HelpCircle}
              href={localePath(locale, "/faq")}
            />
          </div>

          {/* Contact Card */}
          <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-150">
            <SupportCard
              title={t.support.cards.contact.title}
              description={t.support.cards.contact.description}
              buttonText={t.support.cards.contact.button}
              icon={Mail}
              href={localePath(locale, "/contact")}
            />
          </div>

          {/* Concierge Card: a phone line, so only once there is a number */}
          {COMPANY.phone && (
            <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-300">
              <SupportCard
                title={t.support.cards.concierge.title}
                description={t.support.cards.concierge.description}
                phone={COMPANY.phone}
                icon={Phone}
              />
            </div>
          )}
        </div>
      </div>

      <SectionWrapper bg="bg-bg-light">
        <Newsletter t={t.home} />
      </SectionWrapper>

      <Footer t={t.home} />
    </main>
  );
}
