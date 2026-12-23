import type { HelicopterFormData } from "@/lib/schemas/helicopterSchema";
import { toCommonPayload } from "@/lib/schemas/listingBase";
import { createListingFormService, saleOrCharter } from "./listingForm.service";

// Helicopters are PRIVATE_AVIATION listings (asset type HELICOPTER) on the unified /listings API.
const toListingPayload = (data: HelicopterFormData) => ({
  ...toCommonPayload(data),
  category: "PRIVATE_AVIATION",
  assetType: "HELICOPTER",
  ...saleOrCharter(data),
  details: {
    manufacturer: data.manufacturer,
    model: data.model,
    year: data.year,
    serialNumber: data.serialNumber ?? "",
    registrationTail: data.registrationTail ?? "",
    totalHours: data.totalHours ?? null,
    engineHours: data.rotorHours,
    engineModel: data.engineModel,
    passengerCapacity: data.seating,
    rangeNm: data.range ?? null,
    interiorConfig: data.interiorConfig ?? "",
    interiorDetails: data.interiorDetails ?? "",
    avionics: data.avionics ?? "",
    maintenanceHistory: data.maintenance ?? "",
    lastInspectionDate: data.lastInspectionDate || null,
    amenities: data.amenities,
  },
});

export const helicopterService = createListingFormService(toListingPayload);
