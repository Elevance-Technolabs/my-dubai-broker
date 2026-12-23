import type { Listing } from "@/types/listing";

/** The listing's photos, or a stand-in picture when it has none. */
export const listingPhotos = ({ media }: Pick<Listing, "media">) =>
  media.photos.length ? media.photos : ["/images/placeholder.jpg"];
