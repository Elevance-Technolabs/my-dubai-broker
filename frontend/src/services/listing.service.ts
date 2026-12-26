import { type ApiResponse, apiRequest } from "@/core/api";
import type { ListingFilter } from "@/data/categories";
import type { VisitorFilters } from "@/lib/listingFilters";
import type { ListingStateFilter } from "@/lib/listingState";
import { adaptListing } from "@/lib/utils/adaptListing";
import type { ListingInsights } from "@/types/api/listing";
import type { Pagination } from "@/types/api/shared";
import type { CompanyCategory } from "@/types/enums";
import type { Listing } from "@/types/listing";
import type { ListingRecord } from "@/types/listingRecord";

interface ListingsResult<T> {
  listings: T[];
  pagination: Pagination;
}

/** A page of the company's own listings, with the number in each state. */
export type CompanyListings = ListingsResult<ListingRecord> & { counts: Record<ListingStateFilter, number> };

type PageParams = { page?: number; limit?: number };
type CompanyListingParams = PageParams & { state?: ListingStateFilter; search?: string; creatorId?: string };
type PublicListingParams = PageParams & ListingFilter & VisitorFilters & { excludeId?: string };

/** POST /listings/:id/<action>: the company's actions on its own listing. */
const listingAction = (id: string, action: string, body?: Record<string, unknown>) =>
  apiRequest<ListingRecord>(`/listings/${id}/${action}`, { method: "POST", body: body && JSON.stringify(body) });

export const listingService = {
  /** Every listing of the company. */
  getListings: (params?: CompanyListingParams) => apiRequest<CompanyListings>("/listings", { params }),

  /** The listings the signed-in user created. */
  getMyListings: (params?: CompanyListingParams) => apiRequest<CompanyListings>("/listings/my-listings", { params }),

  /** Property developers for the Real Estate Developer dropdown (maintained by the Super Admin). */
  getDevelopers: () => apiRequest<string[]>("/listings/developers"),

  /** withPending: as it will look once pending changes are approved (edit form). */
  getListingById: (id: string, options?: { withPending?: boolean }) =>
    apiRequest<ListingRecord>(`/listings/${id}`, { params: options?.withPending ? { pending: true } : undefined }),

  /** Takes a live listing off the website. */
  unpublishListing: (id: string, reason?: string) => listingAction(id, "unpublish", { reason }),

  /** Marks the listing as sold out; it leaves the website. */
  markSoldOut: (id: string, reason?: string) => listingAction(id, "sold-out", { reason }),

  /** Asks to publish an unpublished / sold-out listing again; it goes to review first. */
  requestRepublish: (id: string) => listingAction(id, "republish"),

  submitListing: (id: string) => listingAction(id, "submit"),

  confirmAvailability: (id: string, isAvailable = true) => listingAction(id, "availability", { isAvailable }),

  pauseListing: (id: string) => listingAction(id, "pause"),

  /** Quality, visibility, performance, leads and history for the detail tabs. */
  getInsights: (id: string) => apiRequest<ListingInsights>(`/listings/${id}/insights`),

  /** Deletes the listing for the company; it stays on record as history. */
  deleteListing: (id: string, reason?: string) =>
    apiRequest(`/listings/${id}`, { method: "DELETE", body: JSON.stringify({ reason }) }),

  getPublicListings: async ({
    assetTypes,
    offeringTypes,
    brands,
    features,
    ...params
  }: PublicListingParams = {}): Promise<ApiResponse<ListingsResult<Listing>>> => {
    const res = await apiRequest<ListingsResult<ListingRecord>>("/listings/public", {
      params: {
        ...params,
        assetType: assetTypes?.join(),
        offeringType: offeringTypes?.join(),
        brand: brands?.join(),
        features: features?.join(),
      },
    });
    return { ...res, data: res.data && { ...res.data, listings: res.data.listings.map(adaptListing) } };
  },

  /** The brands that have a listing on the website. */
  getPublicBrands: (category: CompanyCategory) =>
    apiRequest<string[]>("/listings/public/brands", { params: { category } }),

  /** By id, or by the public reference its address ends with. */
  getPublicListing: async (idOrRef: string): Promise<ApiResponse<Listing>> => {
    const res = await apiRequest<ListingRecord>(`/listings/public/${encodeURIComponent(idOrRef)}`);
    return { ...res, data: res.data && adaptListing(res.data) };
  },
};
