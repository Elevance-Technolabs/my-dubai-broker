import { toCommonPayload } from "@/lib/schemas/listingBase";
import { PROPERTY_TYPES, type RealEstateFormData } from "@/lib/schemas/realEstateSchema";
import { uploadPermit } from "@/services/permit.service";
import { createListingFormService, type ListingFormService } from "./listingForm.service";
import { UploadService } from "./upload.service";

const EMIRATES = ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];

// The listing type decides the offering and which price field is set.
const OFFERING: Record<RealEstateFormData["status"], { offeringType: string; priceField: string }> = {
  SALE: { offeringType: "SALE", priceField: "salePrice" },
  OFF_PLAN: { offeringType: "OFF_PLAN", priceField: "salePrice" },
  RENT_YEARLY: { offeringType: "LONG_TERM_RENT", priceField: "annualRent" },
  RENT_MONTHLY: { offeringType: "LONG_TERM_RENT", priceField: "monthlyRent" },
  SHORT_TERM: { offeringType: "SHORT_TERM_RENT", priceField: "dailyRate" },
};

// Real estate is a REAL_ESTATE-category listing on the unified /listings API.
const toListingPayload = (data: RealEstateFormData) => {
  const offering = OFFERING[data.status];
  const city = data.city?.trim() ?? "";
  return {
    ...toCommonPayload(data),
    category: "REAL_ESTATE",
    assetType: data.propertyType || "VILLA",
    offeringType: offering.offeringType,
    [offering.priceField]: data.price,
    details: {
      propertyType: PROPERTY_TYPES.find((t) => t.value === data.propertyType)?.label ?? data.propertyType,
      // Kept in step with the Location section.
      emirate: EMIRATES.find((e) => e.toLowerCase() === city.toLowerCase()) ?? "",
      community: data.area?.trim() ?? "",
      building: data.building ?? "",
      bedrooms: data.bedrooms,
      bathrooms: data.bathrooms,
      builtUpArea: data.builtUpArea,
      plotArea: data.plotArea ?? null,
      floor: data.floor ?? null,
      totalFloors: data.totalFloors ?? null,
      parking: data.parking ?? null,
      furnished: !!data.furnished,
      completionStatus: data.completionStatus ?? "",
      developer: data.developer ?? "",
      paymentPlan: data.paymentPlan ?? "",
      serviceCharge: data.serviceCharge ?? null,
      views: data.views,
      outdoor: data.outdoor,
      indoor: data.indoor,
      communityFeatures: data.communityFeatures,
      amenities: data.amenities,
      propertyTags: data.propertyTags,
    },
  };
};

export const realEstateService: ListingFormService<RealEstateFormData> = {
  ...createListingFormService(toListingPayload),
  // The permit PDF is uploaded first; the listing is created with it.
  create: async (data) => {
    try {
      const permit = await uploadPermit({
        number: data.permitNumber ?? "",
        document: data.permitDocument as File,
        expiresOn: data.permitExpiresOn ?? "",
      });
      return await UploadService.sendWithPhotos("/listings", "POST", { ...toListingPayload(data), permit });
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : "Permit upload failed" };
    }
  },
};
