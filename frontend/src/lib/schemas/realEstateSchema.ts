import { z } from "zod";
import {
  enumField,
  numberField,
  optionalNumberField,
  optionalText,
  requiredText,
  selectField,
} from "./common";
import { defaultLocationValues, listingBaseShape, validateListingPhotos } from "./listingBase";
import { earliestPermitEnd, permitFileProblem } from "@/services/permit.service";

/**
 * How the property is offered, and so which price the listing has:
 * sale / off-plan → sale price, yearly or monthly rent, short stay → per night.
 */
export const PROPERTY_OFFERINGS = ["SALE", "OFF_PLAN", "RENT_YEARLY", "RENT_MONTHLY", "SHORT_TERM"] as const;
export type PropertyOffering = (typeof PROPERTY_OFFERINGS)[number];

/** Property types (the listing's asset type). */
export const PROPERTY_TYPES = [
  { value: "APARTMENT", label: "Apartment" },
  { value: "VILLA", label: "Villa" },
  { value: "TOWNHOUSE", label: "Townhouse" },
  { value: "PENTHOUSE", label: "Penthouse" },
  { value: "OFFICE", label: "Office" },
  { value: "RETAIL", label: "Retail" },
  { value: "WAREHOUSE", label: "Warehouse" },
  { value: "LAND", label: "Land / plot" },
] as const;

// Real Estate has a permit instead of a licence number.
const { licenseNumber: _licenseNumber, ...propertyBaseShape } = listingBaseShape;

const realEstateShape = {
    ...propertyBaseShape,
    status: enumField("Listing type", PROPERTY_OFFERINGS),
    propertyType: selectField("Property type"),
    building: optionalText("Building / project", 150),
    bedrooms: numberField("Bedrooms", { min: 0, int: true }),
    bathrooms: numberField("Bathrooms", { min: 0, int: true }),
    builtUpArea: numberField("Built-up area", { gt: 0 }),
    plotArea: z.preprocess(
      (val) => (val === 0 || val === "" || val === null ? undefined : val),
      optionalNumberField("Plot area", { gt: 0 }),
    ),
    floor: optionalNumberField("Floor", { int: true }),
    totalFloors: optionalNumberField("Total floors", { min: 0, int: true }),
    parking: optionalNumberField("Parking spaces", { min: 0, int: true }),
    developer: optionalText("Developer", 120),
    completionStatus: optionalText("Completion status"),
    serviceCharge: optionalNumberField("Service charge", { min: 0 }),
    furnished: z.boolean().optional(),
    paymentPlan: optionalText("Payment plan"),

    views: z.array(z.string()),
    outdoor: z.array(z.string()),
    indoor: z.array(z.string()),
    communityFeatures: z.array(z.string()),
    amenities: z.array(z.string()),
    propertyTags: z.array(z.string()),

    // The permit: required when the listing is created. Later permits are sent
    // for review from the listing page, so editing leaves these empty.
    permitNumber: optionalText("Permit number", 100),
    permitDocument: z.custom<File | null | undefined>(
      (v) => v == null || (typeof File !== "undefined" && v instanceof File),
      "Upload the permit document (PDF)",
    ),
    permitExpiresOn: optionalText("Permit end date"),
};

/** Editing: the permit is managed on its own (see ListingPermitPanel). */
export const realEstateSchema = z.object(realEstateShape).superRefine((data, ctx) => {
  validateListingPhotos(data, ctx);
});

/** Creating: the permit number, its PDF and a future end date are required. */
export const newRealEstateSchema = z.object(realEstateShape).superRefine((data, ctx) => {
  validateListingPhotos(data, ctx);
  if (!data.permitNumber?.trim()) {
    ctx.addIssue({ code: "custom", path: ["permitNumber"], message: "Permit number is required" });
  }
  const problem = data.permitDocument ? permitFileProblem(data.permitDocument) : "Upload the permit document (PDF)";
  if (problem) ctx.addIssue({ code: "custom", path: ["permitDocument"], message: problem });
  if (!data.permitExpiresOn) {
    ctx.addIssue({ code: "custom", path: ["permitExpiresOn"], message: "Permit end date is required" });
  } else if (data.permitExpiresOn < earliestPermitEnd()) {
    ctx.addIssue({ code: "custom", path: ["permitExpiresOn"], message: "The permit end date must be in the future" });
  }
});

export type RealEstateFormData = z.infer<typeof realEstateSchema>;
export type RealEstateFormInput = z.input<typeof realEstateSchema>;

export const defaultRealEstateValues: Partial<RealEstateFormData> = {
  title: "",
  description: "",
  price: 0,
  currency: "AED",
  photos: [],
  videoUrl: "",
  vrTourUrl: "",
  qualityNarrative: "",
  primaryEmail: "",
  primaryPhone: "",
  internalReferenceCode: "",
  ...defaultLocationValues,
  status: "SALE",
  propertyType: "",
  permitNumber: "",
  permitDocument: null,
  permitExpiresOn: "",
  building: "",
  bedrooms: 0,
  bathrooms: 0,
  builtUpArea: 0,
  plotArea: 0,
  floor: 0,
  parking: 0,
  developer: "",
  completionStatus: "",
  furnished: false,
  paymentPlan: "",
  views: [],
  outdoor: [],
  indoor: [],
  communityFeatures: [],
  amenities: [],
  propertyTags: [],
};
