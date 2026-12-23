import type React from "react";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import SectionWrapper from "@/components/layout/SectionWrapper";
import Newsletter from "@/components/newsletter/Newsletter";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

const SitemapSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mb-12">
    <h2 className="text-2xl font-canela text-gold mb-4 pb-4 border-b border-gray-100">{title}</h2>
    <div className="space-y-3">{children}</div>
  </div>
);

const SitemapLink = ({ href, label }: { href: string; label: string }) => (
  <a href={href} className="block text-slate-500 hover:text-gold transition-colors font-satoshi text-sm">
    {label}
  </a>
);

export const generateMetadata = pageMetadata("/sitemap");

export default async function SitemapPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "sitemap"]);

  return (
    <main className="bg-white min-h-screen">
      <Navbar
        navClassName="bg-black/20"
        scrollWrapperClassName="text-slate-900"
        scrollTextClassName="text-black"
        t={t.home}
        locale={locale as Locale}
      />
      <PageHero
        title={t.sitemap.hero.title}
        subtitle={t.sitemap.hero.subtitle}
        backgroundImage="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1920&auto=format&fit=crop"
        imageAlt="Sitemap Hero"
      />

      <div className="py-20 page-container">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-20">
          {/* Column 1: Main Offerings */}
          <div>
            <SitemapSection title={t.sitemap.sections.mainOfferings}>
              <SitemapLink href="/" label={t.sitemap.links.home} />

              <SitemapLink href="/category/realEstate" label={t.sitemap.links.realEstate} />

              <SitemapLink href="/category/cars" label={t.sitemap.links.cars} />

              <SitemapLink href="/category/yachts" label={t.sitemap.links.yachts} />

              <SitemapLink href="/category/jets" label={t.sitemap.links.jets} />
            </SitemapSection>
          </div>

          {/* Column 2: Media & Insights / Company */}
          <div>
            <SitemapSection title={t.sitemap.sections.mediaInsights}>
              <SitemapLink href="/the-view" label={t.sitemap.links.blog} />
              <SitemapLink href="/search" label={t.sitemap.links.search} />
              <SitemapLink href="/stories" label={t.sitemap.links.testimonials} />
            </SitemapSection>
            <div className="h-12"></div> {/* Spacer */}
            <SitemapSection title={t.sitemap.sections.company}>
              <SitemapLink href="/about" label={t.sitemap.links.about} />
              <SitemapLink href="/contact" label={t.sitemap.links.contact} />
            </SitemapSection>
          </div>

          {/* Column 3: Support & Legal / User Account */}
          <div>
            <SitemapSection title={t.sitemap.sections.supportLegal}>
              <SitemapLink href="/faq" label={t.sitemap.links.faq} />
              <SitemapLink href="/support" label={t.sitemap.links.support} />
              <SitemapLink href="/privacy" label={t.sitemap.links.privacy} />
              <SitemapLink href="/terms" label={t.sitemap.links.terms} />
            </SitemapSection>
            <div className="h-12"></div> {/* Spacer */}
            <SitemapSection title={t.sitemap.sections.userAccount}>
              <SitemapLink href="/login" label={t.sitemap.links.login} />
              <SitemapLink href="/onboarding" label={t.sitemap.links.register} />
            </SitemapSection>
          </div>
        </div>
      </div>

      <SectionWrapper bg="bg-bg-light">
        <Newsletter t={t.home} />
      </SectionWrapper>

      <Footer t={t.home} />
    </main>
  );
}
