"use client";

import { Anchor, ArrowRight, Car, ChevronLeft, ChevronRight, Home, type LucideIcon, Plane } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { formatPrice } from "@/lib/utils/formatPrice";
import { listingPhotos } from "@/lib/utils/listingPhotos";
import type { Listing, ListingType } from "@/types/listing";

const TYPE_ICONS: Record<ListingType, LucideIcon> = {
  REAL_ESTATE: Home,
  CAR: Car,
  YACHT: Anchor,
  JET: Plane,
  HELICOPTER: Plane,
};

interface ListingCardProps {
  listing: Listing;
  /** An image for the badge on the photo; an icon of the listing's type when not given. */
  badge?: string;
  /** First cards on a page: load the photo straight away (it is the main picture). */
  priority?: boolean;
}

const ListingCard = ({ listing, badge, priority = false }: ListingCardProps) => {
  const { title, price, priceSuffix, currency } = listing;
  const images = listingPhotos(listing);
  const place = listing.location?.name || listing.company?.name || "";
  const TypeIcon = TYPE_ICONS[listing.type];
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  // Only photos that have been shown are rendered (and so downloaded): a card
  // used to fetch every photo of the listing up front.
  const [shown, setShown] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => {
    setShown((prev) => (prev.has(currentImageIndex) ? prev : new Set(prev).add(currentImageIndex)));
  }, [currentImageIndex]);

  const handlePrev = () => {
    // Functional update: quick repeated clicks each move one photo.
    setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const hasManyImages = images.length > 1;

  return (
    // The title's link covers the whole card; the photo buttons sit above it.
    <div className="group relative flex flex-col overflow-hidden has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-gold has-[a:focus-visible]:ring-offset-2">
      <div className="relative aspect-square overflow-hidden">
        {images.map((img, index) =>
          shown.has(index) || index === currentImageIndex ? (
            <Image
              key={img}
              src={img}
              alt={index === 0 ? title : `${title}, photo ${index + 1}`}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 25vw"
              quality={75}
              priority={priority && index === 0}
              className={cn(
                "object-cover ease-in-out transition-all duration-400 group-hover:scale-102",
                index === currentImageIndex ? "opacity-100" : "opacity-0",
              )}
            />
          ) : null,
        )}

        {/* Category badge */}
        <div className="absolute top-4 left-4 z-10">
          {badge ? (
            <img
              loading="lazy"
              decoding="async"
              src={badge}
              alt=""
              className="w-10 h-10 object-contain filter drop-shadow-md"
            />
          ) : (
            <div className="w-10 h-10 bg-black/50 backdrop-blur-sm rounded-full flex items-center justify-center border border-white/20">
              <TypeIcon className="w-5 h-5 text-gold" strokeWidth={1.5} />
            </div>
          )}
        </div>

        {hasManyImages && (
          <>
            <div className="absolute inset-0 z-20 flex items-center justify-between px-2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-300 pointer-events-none">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous photo"
                className="pointer-events-auto w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-white/40 transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next photo"
                className="pointer-events-auto w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-white/40 transition-colors"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            <div className="absolute bottom-4 right-4 bg-black/50 backdrop-blur-sm text-white text-[10px] px-2 py-1 rounded-full font-medium tracking-widest">
              {currentImageIndex + 1} / {images.length}
            </div>
          </>
        )}
      </div>

      {/*
        Fixed rhythm under the photo, the same on every card:
        title (always 2 lines tall) · 12px · gold line · 8px · location (1 line) · 16px · price row.
      */}
      <div className="flex flex-col grow pt-4 pb-4">
        {/* Exactly two lines tall (2 x 1.375 line height). Taller would show the
            top of a third line; short titles keep the height so cards line up. */}
        <h3 className="font-sans font-semibold text-[#1A1A1A] leading-snug line-clamp-2 h-[2.75em]">
          <Link href={listing.path} className="outline-none after:absolute after:inset-0 after:z-10">
            {title}
          </Link>
        </h3>

        <div className="mt-3 h-px w-full bg-gold/70" aria-hidden="true" />

        <p className="mt-2 h-4 text-[#8E8E8E] italic font-sans text-xs leading-4 truncate">{place}</p>

        {/* mt-auto: when a grid row stretches a card, the price stays at the bottom. */}
        <div className="mt-auto pt-4 flex items-center justify-between gap-3">
          {price <= 0 ? (
            <div className="text-[11px] uppercase tracking-widest font-bold text-[#1A1A1A] font-sans">
              Price on request
            </div>
          ) : (
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-[#8E8E8E] font-sans tracking-widest uppercase shrink-0">
                {currency}
              </span>
              <span className="text-base sm:text-lg font-bold text-[#1A1A1A] font-sans leading-none truncate">
                {formatPrice(price, currency, "en-AE", false)}
                {priceSuffix}
              </span>
            </div>
          )}
          <span className="flex items-center gap-1 text-[9px] sm:text-[10px] font-sans font-bold tracking-[0.2em] text-[#8E8E8E] group-hover:text-gold transition-colors duration-300 whitespace-nowrap shrink-0">
            VIEW
            {/* The arrow slides 4px within its own 20px slot, so on hover it never
                leaves the card (the card clips anything past its edge). */}
            <span className="inline-flex w-5 shrink-0" aria-hidden="true">
              <ArrowRight
                size={12}
                className="transition-transform duration-300 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
              />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
};

export default ListingCard;
