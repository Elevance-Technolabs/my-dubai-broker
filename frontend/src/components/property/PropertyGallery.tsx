"use client";

import { X } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import Button from "../ui/Button";

/** The photos beside the large one. */
const GRID_PHOTOS = [2, 3, 4, 5];

interface PropertyGalleryProps {
  images: string[];
  title: string;
}

const PropertyGallery = ({ images, title }: PropertyGalleryProps) => {
  const [showAll, setShowAll] = useState(false);

  // Prevent scrolling when modal is open
  useEffect(() => {
    if (showAll) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [showAll]);

  // Ensure we have at least 5 images, fill with placeholders if needed
  const displayImages = [...images];
  while (displayImages.length < 5) {
    displayImages.push("/images/placeholder.jpg");
  }

  return (
    <div className="relative overflow-hidden">
      <div className="grid grid-cols-1 md:grid-cols-4 grid-rows-2 h-[400px] md:h-[600px] gap-2">
        {/* Main large image */}
        <div className="relative col-span-1 md:col-span-2 row-span-2">
          <Image
            src={displayImages[0]}
            alt={title}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover"
          />
        </div>

        {/* Right side grid */}
        {GRID_PHOTOS.map((number) => (
          <div key={number} className="hidden md:block col-span-1 row-span-1 relative">
            <Image
              src={displayImages[number - 1]}
              alt={`${title}, photo ${number}`}
              fill
              sizes="25vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>

      <div className="absolute bottom-6 right-6 z-10">
        <Button
          variant="outlineWhite"
          className="bg-light text-slate-900 border-none rounded-sm hover:bg-white hover:scale-105 shadow-md backdrop-blur-sm"
          onClick={() => setShowAll(true)}
        >
          View all photos
        </Button>
      </div>

      {/* Full Gallery Modal */}
      {showAll && (
        <div className="fixed inset-0 z-100 bg-white overflow-y-auto">
          <div className="sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-slate-100 px-6 py-4 flex justify-between items-center">
            <h2 className="text-xl font-canela text-slate-900">Property Photos</h2>
            <button
              type="button"
              onClick={() => setShowAll(false)}
              className="p-2 hover:bg-slate-100 rounded-full transition-colors"
              aria-label="Close gallery"
            >
              <X className="w-6 h-6 text-slate-900" />
            </button>
          </div>

          <div className="max-w-7xl mx-auto p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {images.map((img, idx) => (
                <div
                  key={img}
                  className="relative aspect-square rounded-lg overflow-hidden bg-slate-100 shadow-sm hover:shadow-md transition-shadow"
                >
                  <Image
                    src={img}
                    alt={`${title}, photo ${idx + 1}`}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover hover:scale-105 transition-transform duration-500 cursor-zoom-in"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PropertyGallery;
