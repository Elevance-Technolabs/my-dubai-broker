"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import ImageWithLoader from "@/components/ui/ImageWithLoader";

/** The listing's photos: one large at a time, with arrows and thumbnails. */
export function ListingGallery({ photos, title }: { photos: string[]; title: string }) {
  const [current, setCurrent] = useState(0);
  const move = (step: number) => setCurrent((index) => (index + step + photos.length) % photos.length);

  return (
    <div className="lg:col-span-7 relative group select-none">
      <div className="aspect-4/3 overflow-hidden relative border border-gray-100 bg-gray-50">
        {photos.map((img, idx) => (
          <div
            key={img}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              idx === current ? "opacity-100 z-10" : "opacity-0 z-0"
            }`}
          >
            <ImageWithLoader src={img} alt={`${title} - View ${idx + 1}`} className="w-full h-full object-cover" />
          </div>
        ))}

        {/* Carousel Controls - Show on hover */}
        {photos.length > 1 && (
          <div className="absolute inset-0 z-20 flex items-center justify-between p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous photo"
              className="p-3 bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white hover:text-black transition-colors rounded-full pointer-events-auto"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next photo"
              className="p-3 bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white hover:text-black transition-colors rounded-full pointer-events-auto"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}

        {/* Indicators */}
        {photos.length > 1 && (
          <div className="absolute bottom-6 left-0 right-0 z-20 flex justify-center space-x-2">
            {photos.map((img, idx) => (
              <button
                type="button"
                key={img}
                onClick={() => setCurrent(idx)}
                aria-label={`Show photo ${idx + 1}`}
                className={`h-0.5 transition-all duration-300 ${
                  idx === current ? "w-8 bg-white" : "w-4 bg-white/40 hover:bg-white/60"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Thumbnail strip */}
      {photos.length > 1 && (
        <div className="flex space-x-4 mt-4 overflow-x-auto pb-2 scrollbar-hide">
          {photos.map((img, idx) => (
            <button
              type="button"
              key={img}
              onClick={() => setCurrent(idx)}
              className={`relative h-20 w-28 shrink-0 overflow-hidden border transition-all duration-300 ${
                idx === current ? "border-luxury-gold opacity-100" : "border-transparent opacity-50 hover:opacity-100"
              }`}
            >
              <ImageWithLoader src={img} alt={`Show photo ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
