import type { ApiResponse } from "@/core/api";
import type { ListingPhoto } from "@/lib/schemas/listingBase";
import type { ListingRecord } from "@/types/listingRecord";
import { UploadService } from "./upload.service";

export type ListingPayload = { photos: ListingPhoto[] } & Record<string, unknown>;

/** Saves one category's listing form through the unified /listings API. */
export type ListingFormService<TData> = {
  create: (data: TData) => Promise<ApiResponse<ListingRecord>>;
  update: (id: string, data: TData) => Promise<ApiResponse<ListingRecord>>;
};

/** `toPayload` turns the form's values into the fields the API expects. */
export const createListingFormService = <TData>(
  toPayload: (data: TData) => ListingPayload,
): ListingFormService<TData> => ({
  create: (data) => UploadService.sendWithPhotos("/listings", "POST", toPayload(data)),
  update: (id, data) => UploadService.sendWithPhotos(`/listings/${id}`, "PUT", toPayload(data)),
});

/** Sale or charter (per hour or per day): yachts, jets and helicopters. */
export const saleOrCharter = (data: { offeringType: string; rateBasis?: string; price: number }) => {
  if (data.offeringType !== "CHARTER") return { offeringType: "SALE", salePrice: data.price };
  return data.rateBasis === "DAY"
    ? { offeringType: "CHARTER", dailyRate: data.price }
    : { offeringType: "CHARTER", charterRate: data.price };
};
