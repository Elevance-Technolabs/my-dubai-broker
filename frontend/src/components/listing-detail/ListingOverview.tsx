"use client";

import { CheckCircle, Clock, ShieldCheck } from "lucide-react";
import { fmtDate } from "@/lib/utils/format";
import { resolveListingPrice } from "@/lib/utils/listingPrice";
import type { ListingPricing, ListingRecord } from "@/types/listingRecord";
import { ListingGallery } from "./ListingGallery";

const DAY_MS = 24 * 60 * 60 * 1000;

const formatPrice = (pricing: ListingPricing) => {
  const { amount } = resolveListingPrice(pricing);
  if (pricing.priceOnRequest || amount == null) return "Price on Request";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: pricing.currency,
    maximumFractionDigits: 0,
  }).format(amount);
};

/** Photos, price, reference details and description of the company's own listing. */
export function ListingOverview({ listing }: { listing: ListingRecord }) {
  const isDeleted = listing.publicationStatus === "DELETED";
  const paragraphs = listing.description.split("\n").filter((paragraph) => paragraph.trim());
  const daysListed = Math.floor((Date.now() - new Date(listing.timestamps.createdAt).getTime()) / DAY_MS);

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 mb-12">
        <ListingGallery photos={listing.media.photos} title={listing.title} />
        <div className="lg:col-span-5 flex flex-col justify-center">
          <div className="mb-8">
            <p className="text-[10px] uppercase tracking-widest text-luxury-gold mb-4">
              {listing.categoryLabel} Collection
            </p>
            <h1 className="text-4xl md:text-5xl font-serif text-luxury-black leading-tight mb-6">{listing.title}</h1>
            <p className="text-3xl font-light text-gray-600 font-serif">{formatPrice(listing.pricing)}</p>
          </div>

          <div className="border-t border-gray-100 pt-8 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-widest text-gray-400">Seller Reference</span>
              <span className="font-serif text-luxury-black">
                {listing.company?.name || listing.agent?.name || "N/A"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-widest text-gray-400">Date Listed</span>
              <span className="font-serif text-luxury-black">{fmtDate(listing.timestamps.createdAt)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-widest text-gray-400">Asset ID</span>
              <span className="font-sans text-xs text-gray-400 font-light">#{listing.id.toUpperCase()}</span>
            </div>
          </div>

          {!isDeleted && listing.adminRejectionReason && (
            <div className="mt-8 border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p className="text-[10px] uppercase tracking-widest mb-1">Reviewer note</p>
              {listing.adminRejectionReason}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 border-t border-gray-100 pt-12 mb-24">
        <div className="lg:col-span-7">
          <h3 className="text-xl font-serif text-luxury-black mb-6">Asset Narrative</h3>
          <div className="prose prose-p:text-gray-500 prose-p:font-light prose-p:leading-loose prose-p:font-sans max-w-none text-sm text-justify">
            {paragraphs.map((paragraph, idx) => (
              <p
                key={paragraph}
                className={`mb-6 ${idx === 0 ? "first-letter:text-5xl first-letter:font-serif first-letter:text-luxury-black first-letter:float-left first-letter:mr-3 first-letter:mt-[-6px]" : ""}`}
              >
                {paragraph}
              </p>
            ))}
          </div>
        </div>
        <div className="lg:col-span-4 lg:col-start-9">
          <div className="bg-gray-50 p-8 border border-gray-100">
            <h3 className="text-sm font-sans uppercase tracking-widest text-luxury-black mb-6 border-b border-gray-200 pb-4">
              Verification
            </h3>
            <ul className="space-y-4">
              <li className="flex items-start text-sm text-gray-500 font-light">
                <ShieldCheck size={16} className="text-luxury-gold mr-3 mt-0.5" />
                <span>Verified listing</span>
              </li>
              <li className="flex items-start text-sm text-gray-500 font-light">
                <Clock size={16} className="text-luxury-gold mr-3 mt-0.5" />
                <span>Listed {daysListed} days ago</span>
              </li>
              <li className="flex items-start text-sm text-gray-500 font-light">
                <CheckCircle size={16} className="text-luxury-gold mr-3 mt-0.5" />
                <span>Pre-qualified assets only</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
