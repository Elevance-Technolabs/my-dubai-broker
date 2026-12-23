"use client";

import { Home as HomeIcon, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import SectionWrapper from "@/components/layout/SectionWrapper";
import Newsletter from "@/components/newsletter/Newsletter";
import { TrackImpressions } from "@/components/tracking/TrackListing";
import type { Locale } from "@/i18n/config";
import { listingPhotos } from "@/lib/utils/listingPhotos";
import { listingService } from "@/services/listing.service";
import type { HomeDict, SearchDict } from "@/types/dictionary";
import type { Listing } from "@/types/listing";

const PAGE_SIZE = 24;
/** The most the API sends at once. */
const MOST_RESULTS = 96;
const TYPING_PAUSE_MS = 300;

interface SearchContentProps {
  t: {
    home: HomeDict;
    search: SearchDict;
  };
  locale: Locale;
}

const PropertyCard = ({ item, isAr, t }: { item: Listing; isAr: boolean; t: SearchDict }) => {
  return (
    <Link href={item.path} className="group block cursor-pointer">
      {/* Image Container */}
      <div className="relative aspect-4/3 overflow-hidden mb-6">
        <img
          loading="lazy"
          decoding="async"
          src={listingPhotos(item)[0]}
          alt={item.title}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />

        {/* Content Overlay */}
        <div className="absolute top-4 left-4 w-10 h-10 bg-slate-900/80 rounded-full flex items-center justify-center backdrop-blur-sm">
          <HomeIcon className="w-5 h-5 text-gold" strokeWidth={1.5} />
        </div>
      </div>

      {/* Content */}
      <div className={isAr ? "text-right" : "text-left"}>
        <h2 className="text-xl font-sans font-light text-slate-900 mb-2 group-hover:text-gold transition-colors truncate">
          {item.title}
        </h2>

        <p className="text-slate-400 text-[11px] font-sans mb-6">
          {t.by} <span className="text-slate-500">{item.company?.name || item.location?.name || ""}</span>
        </p>

        <div className="flex items-center justify-between border-t border-gray-100 pt-6">
          <span className="text-slate-900 text-lg font-sans font-semibold">
            {item.price > 0
              ? `${item.currency} ${item.price.toLocaleString("en-US")}${item.priceSuffix ?? ""}`
              : "Price on request"}
          </span>
          <span className="text-slate-400 text-[10px] font-bold tracking-[0.2em] uppercase flex items-center gap-1 group-hover:text-gold transition-colors">
            {t.view} <span className="text-xs">→</span>
          </span>
        </div>
      </div>
    </Link>
  );
};

export default function SearchContent({ t, locale }: SearchContentProps) {
  const isAr = locale === "ar";
  const [searchQuery, setSearchQuery] = useState("");
  // The words the results belong to: what was typed, once the visitor pauses.
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [listings, setListings] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(searchQuery.trim());
      setLimit(PAGE_SIZE);
    }, TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;
    listingService.getPublicListings({ search: query || undefined, limit }).then(({ success, data }) => {
      // A slower answer to earlier words must not replace a newer one.
      if (cancelled) return;
      setError(success ? null : "Failed to load listings.");
      setListings(data?.listings ?? []);
      setTotal(data?.pagination.total ?? 0);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [query, limit]);

  return (
    <main className="bg-white min-h-screen">
      <TrackImpressions listingIds={listings.map((item) => item.id)} />
      <Navbar
        t={t.home}
        locale={locale}
        wrapperClassName="!bg-white shadow-sm"
        textClassName="!text-slate-900"
        sellWithUsClassName="text-black"
        loginBtnClasses="text-black border-border-sec"
      />

      <div className="pt-40 pb-20">
        <div className="page-container">
          <h1 className="sr-only">Search luxury listings in Dubai</h1>
          {/* Search Bar */}
          <div className="max-w-3xl mx-auto mb-12">
            <div className="relative">
              <input
                type="text"
                maxLength={100}
                aria-label={t.search.placeholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.search.placeholder}
                className="w-full bg-white border border-slate-200 rounded-full py-5 px-8 pr-16 text-slate-900 font-sans focus:outline-none focus:border-gold shadow-xs transition-all"
              />
              <Search
                aria-hidden="true"
                className={`absolute ${isAr ? "left-6" : "right-6"} top-1/2 -translate-y-1/2 w-6 h-6 text-gold pointer-events-none`}
              />
            </div>
          </div>

          {/* Results Info */}
          <div className="text-center mb-24">
            <p className="text-slate-400 font-sans text-sm tracking-wide">
              {t.search.resultsInfo.replace("{count}", total.toString()).replace("{query}", query)}
            </p>
          </div>

          {/* Grid */}
          {isLoading ? (
            <p className="text-center text-slate-400 font-sans text-sm">Loading...</p>
          ) : error ? (
            <p className="text-center text-slate-400 font-sans text-sm">{error}</p>
          ) : listings.length === 0 ? (
            <p className="text-center text-slate-400 font-sans text-sm">No listings found.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-16">
              {listings.map((item, idx) => (
                <div
                  key={item.id}
                  className="animate-in fade-in slide-in-from-bottom-8 duration-1000"
                  style={{ animationDelay: `${(idx % PAGE_SIZE) * 50}ms` }}
                >
                  <PropertyCard item={item} isAr={isAr} t={t.search} />
                </div>
              ))}
            </div>
          )}

          {listings.length < Math.min(total, MOST_RESULTS) && (
            <div className="mt-16 text-center">
              <button
                type="button"
                onClick={() => setLimit(limit + PAGE_SIZE)}
                className="px-8 py-4 border border-slate-200 text-xs font-sans font-bold uppercase tracking-widest text-slate-700 hover:border-gold hover:text-gold transition-colors"
              >
                Show more
              </button>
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
