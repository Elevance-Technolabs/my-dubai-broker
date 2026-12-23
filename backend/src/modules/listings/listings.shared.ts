import { type Listing, type Prisma, PublicationStatus } from "../../../generated/prisma/client.js";
import { isPlatformStaff } from "../../middleware/permissions.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { Requester } from "../../utils/request.js";

export const listingIncludes = {
	realEstateListing: true,
	carListing: true,
	yachtListing: true,
	privateAviationListing: true,
	collectibleListing: true,
	availability: true,
	company: {
		select: { id: true, name: true, slug: true, companyLogoUrl: true },
	},
	creator: {
		select: { id: true, name: true, email: true, image: true },
	},
	qualitySnapshot: true,
	rankSnapshot: true,
	deletedBy: { select: { id: true, name: true } },
} satisfies Prisma.ListingInclude;

/** The price columns; a listing has one active price at a time. */
export const PRICE_FIELDS = ["salePrice", "annualRent", "monthlyRent", "dailyRate", "charterRate"] as const;

/** The price shown for a listing, whichever column holds it. */
export const activePrice = (listing: Pick<Listing, (typeof PRICE_FIELDS)[number]>) => {
	const field = PRICE_FIELDS.find((name) => listing[name] != null);
	return field ? Number(listing[field]) : null;
};

/** Each category's detail record on a listing. */
export const DETAIL_RELATIONS = {
	REAL_ESTATE: "realEstateListing",
	CARS: "carListing",
	YACHTS: "yachtListing",
	PRIVATE_AVIATION: "privateAviationListing",
	COLLECTIBLES: "collectibleListing",
} as const;

// Company users may only read or act on their own company's listings.
export const assertListingAccess = (listingCompanyId: string, requester: Requester, action: string) => {
	if (!isPlatformStaff(requester.role) && requester.companyId !== listingCompanyId) {
		throw new AppError(`You do not have permission to ${action} this listing`, 403);
	}
};

/** Deleted listings are kept read-only as history. */
export const assertNotDeleted = (listing: { publicationStatus: PublicationStatus }) => {
	if (listing.publicationStatus === PublicationStatus.DELETED) {
		throw new AppError("This listing has been deleted and can no longer be changed.", 400);
	}
};

export const loadForCompanyAction = async (listingId: string, requester: Requester, action: string) => {
	const listing = await prisma.listing.findUnique({ where: { id: listingId } });
	if (!listing) throw new AppError("Listing not found", 404);
	if (isPlatformStaff(requester.role) || requester.companyId !== listing.companyId) {
		throw new AppError(`You do not have permission to ${action} this listing`, 403);
	}
	assertNotDeleted(listing);
	return listing;
};
