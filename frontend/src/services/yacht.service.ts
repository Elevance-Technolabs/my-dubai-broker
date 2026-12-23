import { toCommonPayload } from "@/lib/schemas/listingBase";
import type { YachtFormData } from "@/lib/schemas/yachtSchema";
import { createListingFormService, saleOrCharter } from "./listingForm.service";

// Yachts are YACHTS-category listings on the unified /listings API.
// Sale -> sale price; charter -> rate per hour or per day.
const toListingPayload = (data: YachtFormData) => ({
  ...toCommonPayload(data),
  category: "YACHTS",
  assetType: data.yachtType || "MOTOR_YACHT",
  ...saleOrCharter(data),
  details: {
    builder: data.make,
    model: data.model ?? "",
    year: data.year,
    lengthFt: data.length,
    beamFt: data.beam,
    draftFt: data.draft ?? null,
    hullMaterial: data.materials ?? "",
    cabins: data.cabins ?? null,
    guestCapacity: data.guestCapacity ?? null,
    crewCapacity: data.crewCapacity ?? null,
    crewIncluded: !!data.crewIncluded,
    engineHours: data.engineHours ?? null,
    engines: data.engines ?? "",
    flag: data.flag ?? "",
    registrationNumber: data.registrationNumber ?? "",
    classification: data.classification ?? "",
    navigation: data.navigation,
    amenities: data.amenities,
    charterAvailability: data.charterAvailability ?? "",
    // The marina in the Location section is also the yacht's home port.
    homePort: data.operatingBase ?? "",
  },
});

export const yachtService = createListingFormService(toListingPayload);
