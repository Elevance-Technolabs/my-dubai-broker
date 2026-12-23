import Link from "next/link";
import type React from "react";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import SectionWrapper from "@/components/layout/SectionWrapper";
import Newsletter from "@/components/newsletter/Newsletter";
import { allListingsPath, CATEGORIES, categoryPath } from "@/data/categories";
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
  <Link href={href} className="block text-slate-500 hover:text-gold transition-colors font-satoshi text-sm">
    {label}
  </Link>
);

export const generateMetadata = pageMetadata("/sitemap");

export default async function SitemapPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "sitemap", "blog"]);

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
        imageAlt="Dubai skyscrapers seen from below"
      />

      <div className="py-20 page-container">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-20">
          {/* Column 1: Main Offerings */}
          <div>
            <SitemapSection title={t.sitemap.sections.mainOfferings}>
              <SitemapLink href="/" label={t.sitemap.links.home} />
              {CATEGORIES.map((category) => (
                <SitemapLink
                  key={category.slug}
                  href={categoryPath(category)}
                  label={t.home.navbar.menu[category.key]}
                />
              ))}
            </SitemapSection>
            <div className="h-12"></div> {/* Spacer */}
            <SitemapSection title={t.sitemap.links.allListings}>
              {CATEGORIES.map((category) => (
                <SitemapLink
                  key={category.slug}
                  href={allListingsPath(category)}
                  label={t.home.navbar.menu[category.key]}
                />
              ))}
            </SitemapSection>
          </div>

          {/* Column 2: Media & Insights / Company */}
          <div>
            <SitemapSection title={t.sitemap.sections.mediaInsights}>
              <SitemapLink href="/the-view" label={t.sitemap.links.blog} />
              {t.blog.articles.map(({ slug, title }) =>
                slug ? <SitemapLink key={slug} href={`/the-view/${slug}`} label={title} /> : null,
              )}
              <SitemapLink href="/search" label={t.sitemap.links.search} />
            </SitemapSection>
            <div className="h-12"></div> {/* Spacer */}
            <SitemapSection title={t.sitemap.sections.company}>
              <SitemapLink href="/about" label={t.sitemap.links.about} />
              <SitemapLink href="/trusted-journeys" label={t.sitemap.links.journeys} />
              <SitemapLink href="/buying-standards" label={t.sitemap.links.standards} />
              <SitemapLink href="/brand-visibility" label={t.sitemap.links.brand} />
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
              <SitemapLink href="/business-terms" label={t.sitemap.links.businessTerms} />
            </SitemapSection>
            <div className="h-12"></div> {/* Spacer */}
            <SitemapSection title={t.sitemap.sections.userAccount}>
              <SitemapLink href="/login" label={t.sitemap.links.login} />
              <SitemapLink href="/sell-with-us" label={t.sitemap.links.register} />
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
