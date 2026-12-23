import { cache } from "react";
import { listingService } from "@/services/listing.service";

/**
 * A live listing by id or public reference, read once per request; null when there is none.
 * Any other failure throws: a server that is down must not tell search engines the listing is gone.
 */
export const getPublicListing = cache(async (idOrRef: string) => {
  const { data, status, error } = await listingService.getPublicListing(idOrRef);
  if (data) return data;
  if (status === 404) return null;
  throw new Error(`Listing ${idOrRef} could not be loaded: ${error}`);
});
