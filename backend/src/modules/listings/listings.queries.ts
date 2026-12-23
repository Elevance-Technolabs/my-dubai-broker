import type { ApprovalStatus, CompanyCategory, Prisma, PublicationStatus } from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";
import { type Page, pageInfo, skipOf } from "../../utils/pagination.js";
import type { Requester } from "../../utils/request.js";
import { mapToListing } from "./listings.mapper.js";
import { ON_WEBSITE, type PublicListingFilters, publicListingsWhere } from "./listings.search.js";
import { assertListingAccess, DETAIL_RELATIONS, listingIncludes, PRICE_FIELDS } from "./listings.shared.js";
import type { PendingChanges } from "./listings.types.js";

type ListingRecord = Prisma.ListingGetPayload<{
	include: typeof listingIncludes;
}>;

/**
 * The listing as it will look once its pending changes are approved; used to
 * pre-fill the edit form so a second edit continues from the first.
 */
const withPendingApplied = (listing: ListingRecord): ListingRecord => {
	const pending = listing.pendingChanges as PendingChanges | null;
	if (!pending) return listing;
	const { details, ...fields } = pending.data ?? {};
	const merged: Record<string, unknown> = { ...listing, ...fields };
	// A listing has one active price: a new one clears the others.
	const newPrice = PRICE_FIELDS.some((f) => fields[f] != null);
	for (const f of PRICE_FIELDS) merged[f] = newPrice ? (fields[f] ?? null) : listing[f];
	if (pending.photoKeys?.length) merged.photoUrls = pending.photoKeys;
	if (details) {
		const relation = DETAIL_RELATIONS[listing.category];
		merged[relation] = { ...(listing[relation] ?? {}), ...details };
	}
	return merged as ListingRecord;
};

export const getListings = async (
	page: Page,
	filters: {
		companyId?: string;
		creatorId?: string;
		approvalStatus?: ApprovalStatus;
		publicationStatus?: PublicationStatus;
		category?: CompanyCategory;
		search?: string;
	} = {},
) => {
	const where: Prisma.ListingWhereInput = {
		...(filters.companyId ? { companyId: filters.companyId } : {}),
		...(filters.creatorId ? { creatorId: filters.creatorId } : {}),
		...(filters.approvalStatus ? { approvalStatus: filters.approvalStatus } : {}),
		...(filters.publicationStatus ? { publicationStatus: filters.publicationStatus } : {}),
		...(filters.category ? { category: filters.category } : {}),
		...(filters.search
			? {
					OR: [
						{ title: { contains: filters.search, mode: "insensitive" } },
						{ publicRef: { contains: filters.search, mode: "insensitive" } },
						{
							company: {
								name: { contains: filters.search, mode: "insensitive" },
							},
						},
					],
				}
			: {}),
	};

	const [listings, total] = await Promise.all([
		prisma.listing.findMany({
			where,
			include: listingIncludes,
			orderBy: { createdAt: "desc" },
			skip: skipOf(page),
			take: page.limit,
		}),
		prisma.listing.count({ where }),
	]);

	return {
		listings: listings.map((l) => mapToListing(l)),
		pagination: pageInfo(total, page),
	};
};

export const getMyListings = (userId: string, page: Page) => getListings(page, { creatorId: userId });

export const getListingById = async (id: string, requester: Requester, { withPending = false } = {}) => {
	const listing = await prisma.listing.findUnique({
		where: { id },
		include: listingIncludes,
	});
	if (!listing) return null;
	assertListingAccess(listing.companyId, requester, "view");
	// withPending: as it will look once its pending changes are approved
	// (the edit form starts from there).
	return mapToListing(withPending ? withPendingApplied(listing) : listing);
};

export const getPublicListings = async (page: Page, filters: PublicListingFilters = {}) => {
	const where = await publicListingsWhere(filters);
	const [listings, total] = await Promise.all([
		prisma.listing.findMany({
			where,
			include: listingIncludes,
			orderBy: { createdAt: "desc" },
			skip: skipOf(page),
			take: page.limit,
		}),
		prisma.listing.count({ where }),
	]);

	return {
		listings: listings.map((l) => mapToListing(l, { forPublic: true })),
		pagination: pageInfo(total, page),
	};
};

/** By id, or by the public reference the website's addresses end with (MDB-CR-00001). */
export const getPublicListing = async (idOrRef: string) => {
	const listing = await prisma.listing.findFirst({
		where: { ...ON_WEBSITE, OR: [{ id: idOrRef }, { publicRef: idOrRef.toUpperCase() }] },
		include: listingIncludes,
	});
	if (!listing) return null;
	return mapToListing(listing, { forPublic: true });
};
