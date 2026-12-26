import type { CarFormInput } from "@/lib/schemas/carSchema";
import type { HelicopterFormInput } from "@/lib/schemas/helicopterSchema";
import type { JetFormInput } from "@/lib/schemas/jetSchema";
import { fromListingLocation, fromListingPhotos } from "@/lib/schemas/listingBase";
import type { RealEstateFormInput } from "@/lib/schemas/realEstateSchema";
import type { YachtFormInput } from "@/lib/schemas/yachtSchema";
import type { ListingPricing, ListingRecord } from "@/types/listingRecord";

/** An existing listing as the values of its category's form. */
export type EditableListing =
  | { form: "cars"; values: Partial<CarFormInput> }
  | { form: "jets"; values: Partial<JetFormInput> }
  | { form: "helicopters"; values: Partial<HelicopterFormInput> }
  | { form: "yachts"; values: Partial<YachtFormInput> }
  | { form: "realEstate"; values: Partial<RealEstateFormInput> };

const text = (value: unknown) => (value == null ? "" : String(value));
const list = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);
const dateOnly = (value: unknown) => text(value).slice(0, 10);

const currentPrice = (pricing: ListingPricing) =>
  (pricing.offeringType === "CHARTER" ? (pricing.charterRate ?? pricing.dailyRate) : null) ??
  pricing.salePrice ??
  pricing.annualRent ??
  pricing.monthlyRent ??
  pricing.dailyRate ??
  pricing.charterRate ??
  0;

const commonValues = (listing: ListingRecord) => ({
  title: listing.title,
  description: listing.description ?? "",
  price: currentPrice(listing.pricing),
  currency: listing.pricing.currency ?? "AED",
  // Cover first, in the listing's order.
  photos: fromListingPhotos(listing.media.photos),
  videoUrl: listing.media.video ?? "",
  vrTourUrl: listing.media.vrTour ?? "",
  // Not persisted by the backend; prefilled so the required field doesn't block saving.
  qualityNarrative: listing.description ?? "",
  internalReferenceCode: listing.internalRef ?? "",
  licenseNumber: listing.licenseNumber ?? "",
  primaryName: listing.contact?.name ?? "",
  primaryEmail: listing.contact?.email ?? "",
  primaryPhone: listing.contact?.phone ?? "",
  showPrimaryPhone: !!listing.contact?.showPhone,
  ...fromListingLocation(listing),
});

const saleOrCharterType = (pricing: ListingPricing) => (pricing.offeringType === "CHARTER" ? "CHARTER" : "SALE");

const aircraftValues = ({ pricing, details: d }: ListingRecord) =>
  ({
    offeringType: saleOrCharterType(pricing),
    rateBasis: pricing.dailyRate != null && pricing.charterRate == null ? "DAY" : "HOUR",
    manufacturer: text(d.manufacturer),
    model: text(d.model),
    year: d.year,
    serialNumber: text(d.serialNumber),
    registrationTail: text(d.registrationTail),
    interiorConfig: text(d.interiorConfig),
    interiorDetails: text(d.interiorDetails),
    avionics: text(d.avionics),
    lastInspectionDate: dateOnly(d.lastInspectionDate),
    amenities: list(d.amenities),
  }) as const;

const jetValues = (listing: ListingRecord): Partial<JetFormInput> => {
  const d = listing.details;
  return {
    ...commonValues(listing),
    ...aircraftValues(listing),
    totalHours: d.totalHours,
    engineHours: d.engineHours ?? undefined,
    passengerCapacity: d.passengerCapacity,
    range: d.rangeNm,
    maintenanceHistory: text(d.maintenanceHistory),
  };
};

const helicopterValues = (listing: ListingRecord): Partial<HelicopterFormInput> => {
  const d = listing.details;
  return {
    ...commonValues(listing),
    ...aircraftValues(listing),
    totalHours: d.totalHours ?? undefined,
    rotorHours: d.engineHours,
    engineModel: text(d.engineModel),
    seating: d.passengerCapacity,
    range: d.rangeNm ?? undefined,
    maintenance: text(d.maintenanceHistory),
  };
};

const carValues = (listing: ListingRecord): Partial<CarFormInput> => {
  const { pricing, details: d } = listing;
  return {
    ...commonValues(listing),
    offeringType:
      pricing.offeringType === "SHORT_TERM_RENT" || pricing.offeringType === "LONG_TERM_RENT"
        ? pricing.offeringType
        : "SALE",
    brand: text(d.make),
    bodyType: text(listing.assetType),
    model: text(d.model),
    year: d.year,
    variant: text(d.variant),
    mileage: d.mileage ?? 0,
    condition: text(d.condition),
    transmission: text(d.transmission),
    fuelType: text(d.fuelType),
    engineSize: text(d.engineSize),
    horsepower: d.horsepower ?? undefined,
    color: text(d.exteriorColor),
    interiorColor: text(d.interiorColor),
    doors: d.doors ?? undefined,
    seats: d.seats ?? undefined,
    regionalSpec: text(d.regionalSpec),
    registrationYear: d.registrationYear ?? undefined,
    plateNumber: text(d.plateNumber),
    chassisNumber: text(d.chassisNumber),
    warranty: !!d.warranty,
    serviceHistory: !!d.serviceHistory,
    options: list(d.options),
    rentalTerms: text(d.rentalTerms),
    negotiable: !!pricing.negotiable,
  };
};

const yachtValues = (listing: ListingRecord): Partial<YachtFormInput> => {
  const { pricing, details: d } = listing;
  const common = commonValues(listing);
  return {
    ...common,
    // Older yachts kept the home port only in their details.
    operatingBase: common.operatingBase || text(d.homePort),
    offeringType: saleOrCharterType(pricing),
    rateBasis: pricing.charterRate != null ? "HOUR" : "DAY",
    yachtType: text(listing.assetType),
    make: text(d.builder),
    model: text(d.model),
    year: d.year,
    length: d.lengthFt,
    beam: d.beamFt,
    draft: d.draftFt ?? undefined,
    engineHours: d.engineHours ?? undefined,
    engines: text(d.engines),
    cabins: d.cabins ?? undefined,
    guestCapacity: d.guestCapacity ?? undefined,
    crewCapacity: d.crewCapacity ?? undefined,
    crewIncluded: !!d.crewIncluded,
    materials: text(d.hullMaterial),
    flag: text(d.flag),
    registrationNumber: text(d.registrationNumber),
    classification: text(d.classification),
    charterAvailability: text(d.charterAvailability),
    navigation: list(d.navigation),
    amenities: list(d.amenities),
  };
};

const propertyStatus = ({ offeringType, monthlyRent, annualRent }: ListingPricing) => {
  if (offeringType === "OFF_PLAN") return "OFF_PLAN";
  if (offeringType === "SHORT_TERM_RENT") return "SHORT_TERM";
  if (offeringType !== "LONG_TERM_RENT") return "SALE";
  return monthlyRent != null && annualRent == null ? "RENT_MONTHLY" : "RENT_YEARLY";
};

const realEstateValues = (listing: ListingRecord): Partial<RealEstateFormInput> => {
  const { pricing, details: d } = listing;
  return {
    ...commonValues(listing),
    status: propertyStatus(pricing),
    propertyType: text(listing.assetType),
    building: text(d.building),
    bedrooms: d.bedrooms,
    bathrooms: d.bathrooms,
    builtUpArea: d.builtUpArea,
    plotArea: d.plotArea ?? undefined,
    floor: d.floor ?? undefined,
    totalFloors: d.totalFloors ?? undefined,
    parking: d.parking ?? undefined,
    developer: text(d.developer),
    completionStatus: text(d.completionStatus),
    serviceCharge: d.serviceCharge != null ? Number(d.serviceCharge) : undefined,
    furnished: !!d.furnished,
    paymentPlan: text(d.paymentPlan),
    views: list(d.views),
    outdoor: list(d.outdoor),
    indoor: list(d.indoor),
    communityFeatures: list(d.communityFeatures),
    amenities: list(d.amenities),
    propertyTags: list(d.propertyTags),
  };
};

/** Null when the listing's category has no form yet (Collectibles). */
export const toEditableListing = (listing: ListingRecord): EditableListing | null => {
  switch (listing.category) {
    case "CARS":
      return { form: "cars", values: carValues(listing) };
    case "YACHTS":
      return { form: "yachts", values: yachtValues(listing) };
    case "REAL_ESTATE":
      return { form: "realEstate", values: realEstateValues(listing) };
    case "PRIVATE_AVIATION":
      if (listing.assetType === "JET") return { form: "jets", values: jetValues(listing) };
      if (listing.assetType === "HELICOPTER") return { form: "helicopters", values: helicopterValues(listing) };
      return null;
    default:
      return null;
  }
};
