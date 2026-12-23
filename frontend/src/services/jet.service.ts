import type { JetFormData } from "@/lib/schemas/jetSchema";
import { toCommonPayload } from "@/lib/schemas/listingBase";
import { createListingFormService, saleOrCharter } from "./listingForm.service";

// Jets are PRIVATE_AVIATION listings (asset type JET) on the unified /listings API.
const toListingPayload = (data: JetFormData) => ({
  ...toCommonPayload(data),
  category: "PRIVATE_AVIATION",
  assetType: "JET",
  ...saleOrCharter(data),
  details: {
    manufacturer: data.manufacturer,
    model: data.model,
    year: data.year,
    serialNumber: data.serialNumber ?? "",
    registrationTail: data.registrationTail ?? "",
    totalHours: data.totalHours,
    engineHours: data.engineHours ?? null,
    passengerCapacity: data.passengerCapacity,
    rangeNm: data.range,
    interiorConfig: data.interiorConfig ?? "",
    interiorDetails: data.interiorDetails ?? "",
    avionics: data.avionics ?? "",
    maintenanceHistory: data.maintenanceHistory ?? "",
    lastInspectionDate: data.lastInspectionDate || null,
    amenities: data.amenities,
  },
});

export const jetService = createListingFormService(toListingPayload);
