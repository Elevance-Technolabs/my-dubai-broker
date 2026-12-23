import { Bath, Bed, Car, Gauge, MapPin, Maximize2, Move, Ruler, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { fmtNumber } from "@/lib/utils/format";
import { formatPrice } from "@/lib/utils/formatPrice";
import { listingPhotos } from "@/lib/utils/listingPhotos";
import type { Listing } from "@/types/listing";

interface MainListingCardProps {
  listing: Listing;
}

const getSpecs = (listing: Listing) => {
  switch (listing.type) {
    case "REAL_ESTATE":
      return [
        { icon: Bed, label: `${listing.bedrooms} Beds` },
        { icon: Bath, label: `${listing.bathrooms} Baths` },
        { icon: Move, label: `${listing.builtUpArea} SqFt` },
        { icon: Car, label: `${listing.parking ?? 0} Parking Space` },
      ];
    case "CAR":
      return [
        { icon: Car, label: listing.brand },
        { icon: Gauge, label: `${fmtNumber(listing.mileage)} km` },
        { icon: Ruler, label: listing.transmission },
        { icon: Car, label: `${listing.year}` },
      ];
    case "YACHT":
      return [
        { icon: Ruler, label: `${listing.length} ft` },
        { icon: Users, label: `${listing.cabins} Cabins` },
        { icon: Car, label: listing.make },
        { icon: Car, label: `${listing.year}` },
      ];
    case "JET":
    case "HELICOPTER":
      return [
        { icon: Car, label: listing.manufacturer },
        {
          icon: Users,
          label: `${listing.passengerCapacity ?? listing.seating ?? "-"} Seats`,
        },
        { icon: Ruler, label: `${listing.range ?? "-"} nm Range` },
        { icon: Car, label: `${listing.year}` },
      ];
    default:
      return [];
  }
};

const getSubtitle = (listing: Listing) => {
  switch (listing.type) {
    case "REAL_ESTATE":
      return listing.propertyType;
    case "CAR":
      return `${listing.brand} ${listing.model}`;
    case "YACHT":
      return `${listing.make} ${listing.model}`;
    case "JET":
    case "HELICOPTER":
      return `${listing.manufacturer} ${listing.model}`;
    default:
      return "Asset";
  }
};

const MainListingCard = ({ listing }: MainListingCardProps) => {
  const isRealEstate = listing.type === "REAL_ESTATE";
  const { lat, lng, name: place } = listing.location ?? {};
  const images = listingPhotos(listing);
  const specs = getSpecs(listing);

  return (
    <Link
      href={listing.path}
      className="block my-10 bg-white overflow-hidden shadow-sm border border-slate-100 mb-8 p-4"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Images */}
        <div className="lg:col-span-5 space-y-4">
          <div className="relative aspect-4/3 overflow-hidden group">
            <Image
              src={images[0]}
              alt={listing.title}
              fill
              sizes="(max-width: 1024px) 100vw, 42vw"
              priority
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute top-4 left-4 bg-[#FFB800] text-white text-[10px] font-bold uppercase px-3 py-1">
              Featured
            </div>
            <div className="absolute bottom-4 right-4 bg-black/50 text-white text-[10px] px-2 py-1 rounded flex items-center gap-1">
              <Maximize2 size={12} />
              1/{images.length}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {images.slice(1, 3).map((img, index) => (
              <div key={img} className="relative aspect-video overflow-hidden">
                <Image
                  src={img}
                  alt={`${listing.title}, photo ${index + 2}`}
                  fill
                  sizes="25vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Middle: Details */}
        <div
          className={cn(
            "lg:col-span-4 flex flex-col justify-between py-2",
            isRealEstate ? "lg:col-span-4" : "lg:col-span-7",
          )}
        >
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold font-satoshi mb-2">{listing.title}</h2>
              <p className="text-lg font-bold font-satoshi mb-1">
                {listing.price > 0 ? formatPrice(listing.price, listing.currency, "en-AE") : "Price on request"}
                {listing.priceSuffix}
              </p>
              <p className="text-sm text-slate-500 font-sans">{getSubtitle(listing)}</p>
              {listing.location?.name && (
                <p className="text-xs text-slate-400 font-sans mt-1 flex items-center gap-1">
                  <MapPin size={12} /> {listing.location.name}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-y-4 gap-x-2 border-t border-slate-100 pt-6">
              {specs.map(({ icon: Icon, label }) => (
                <div key={String(label)} className="flex items-center gap-3">
                  <Icon size={16} className="text-slate-400" />
                  <span className="text-xs text-slate-600 font-sans">{label}</span>
                </div>
              ))}
            </div>

            <div className="pt-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-black mb-3 font-satoshi italic">
                Curator's Note
              </h3>
              <p className="text-sm text-slate-600 font-sans leading-relaxed line-clamp-4">{listing.description}</p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-8 mt-auto border-t border-slate-50">
            <div className="flex items-center gap-6">
              <div className="w-20 h-8 relative">
                <Image
                  src={"/images/logo/light-logo.svg"}
                  alt="Broker Logo"
                  fill
                  className="object-contain invert-100"
                />
              </div>
              {listing.company?.name && (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 font-sans">Curated by</span>
                  <span className="text-xs font-bold font-satoshi">{listing.company.name}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Map (Only for Real Estate) */}
        {isRealEstate && (
          <div className="lg:col-span-3">
            <div className="h-full overflow-hidden relative border border-slate-100 group">
              <iframe
                src={`https://www.google.com/maps?q=${encodeURIComponent(lat && lng ? `${lat},${lng}` : place || "Dubai")}&output=embed`}
                className="absolute inset-0 w-full h-full border-0 grayscale opacity-80"
                allowFullScreen={false}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title={`Map of ${place || "Dubai"}`}
              />
            </div>
          </div>
        )}
      </div>
    </Link>
  );
};

export default MainListingCard;
