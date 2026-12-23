import {
	ApprovalStatus,
	AssetType,
	type CompanyCategory,
	type Currency,
	OfferingType,
	Prisma,
	PublicationStatus,
} from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";
import { PRICE_FIELDS } from "./listings.shared.js";

export type Range = { min?: number; max?: number };

export type PublicListingFilters = {
	category?: CompanyCategory;
	assetTypes?: AssetType[];
	offeringTypes?: OfferingType[];
	area?: string;
	/** Car makes, yacht builders or aircraft manufacturers. */
	brands?: string[];
	excludeId?: string;
	/** Words typed in a search box; every one of them must fit. */
	search?: string;
	/** In AED. */
	price?: Range;
	minBedrooms?: number;
	/** Built-up area in square feet. */
	size?: Range;
	year?: Range;
	/** Yacht length in feet. */
	length?: Range;
	/** How far an aircraft flies, in nautical miles. */
	minRange?: number;
	features?: Feature[];
};

/** The only listings the website shows. */
export const ON_WEBSITE = { approvalStatus: ApprovalStatus.APPROVED, publicationStatus: PublicationStatus.LIVE };

/** What one unit is worth in AED. The first four are pegged; the euro and the pound are approximate. */
const AED_RATES: Record<Currency, number> = { AED: 1, USD: 3.6725, SAR: 0.9793, QAR: 1.0089, EUR: 4.2, GBP: 4.9 };

/**
 * The property features visitors can filter by, and the words that tell a listing has one.
 * Sellers write features in their own words ("Infinity pool", "Shared pool"), so these are parts of words;
 * \M is the end of one, so that "pet" does not find "petrol".
 */
const FEATURE_WORDS = {
	pool: ["pool"],
	garden: ["garden"],
	gym: ["gym"],
	parking: ["parking", "garage"],
	security: ["security"],
	concierge: ["concierge"],
	smartHome: ["smart home"],
	elevator: ["elevator", "lifts?\\M"],
	beachfront: ["beach"],
	seaView: ["sea\\M", "seaview"],
	golf: ["golf"],
	gated: ["gated"],
	pets: ["pets?\\M"],
	familyFriendly: ["kids", "school"],
} as const;

export type Feature = keyof typeof FEATURE_WORDS;
export const FEATURES = Object.keys(FEATURE_WORDS) as Feature[];

const within = ({ min, max }: Range) => ({
	...(min !== undefined && { gte: min }),
	...(max !== undefined && { lte: max }),
});

/** Listings whose shown price is in the range. A price on request is hidden, so it never matches. */
const isPriced = ({ min, max }: Range): Prisma.ListingWhereInput => ({
	priceOnRequest: false,
	OR: Object.entries(AED_RATES).map(([currency, rate]) => {
		const price = within({ min: min && min / rate, max: max && max / rate });
		return { currency: currency as Currency, OR: PRICE_FIELDS.map((field) => ({ [field]: price })) };
	}),
});

const isBrand = (brand: string): Prisma.ListingWhereInput[] => {
	const name = { startsWith: brand, mode: "insensitive" } as const;
	return [
		{ carListing: { make: name } },
		{ yachtListing: { builder: name } },
		{ privateAviationListing: { manufacturer: name } },
	];
};

const isFromYear = (range: Range): Prisma.ListingWhereInput[] => {
	const year = within(range);
	return [
		{ carListing: { year } },
		{ yachtListing: { year } },
		{ privateAviationListing: { year } },
		{ collectibleListing: { year } },
	];
};

/** The ids of the live properties that have every one of the features. */
const propertiesWith = async (features: Feature[]) => {
	const text = Prisma.sql`array_to_string(r."views" || r."outdoor" || r."indoor" || r."communityFeatures" || r."amenities" || r."propertyTags", ' ')`;
	const conditions = features.map((feature) => {
		// \m: the start of a word, so that "sea" does not find "research".
		const pattern = `\\m(${FEATURE_WORDS[feature].join("|")})`;
		return Prisma.sql`${text} ~* ${pattern}`;
	});
	const rows = await prisma.$queryRaw<{ id: string }[]>`
		SELECT l."id" FROM "real_estate_listings" r JOIN "listings" l ON l."id" = r."listingId"
		WHERE l."approvalStatus" = 'APPROVED' AND l."publicationStatus" = 'LIVE'
		AND ${Prisma.join(conditions, " AND ")}`;
	return rows.map(({ id }) => id);
};

// ─── Search box ──────────────────────────────────────────────

const MAX_WORDS = 8;
/** Words that say nothing about a listing here. */
const FILLER_WORDS = new Set("a an and at by for in luxury near of on or private the to with".split(" "));

/** "Villas" and "villa" are the same word, as are "properties" and "property". */
const singular = (word: string) => (word.length > 3 ? word.replace(/ies$/, "y").replace(/([^s])s$/, "$1") : word);

const CATEGORY_WORDS: Record<CompanyCategory, string[]> = {
	REAL_ESTATE: ["property", "real", "estate", "home", "house"],
	CARS: ["car", "vehicle"],
	YACHTS: ["yacht", "boat"],
	PRIVATE_AVIATION: ["aircraft", "aviation", "plane"],
	COLLECTIBLES: ["collectible"],
};

/** SPORTS_CAR is found by "sport", "car" and "sportscar". */
const wordsOf = (value: string) => {
	const parts = value.toLowerCase().split("_");
	return [...parts.map(singular), parts.join("")];
};

const typesNamed = (word: string) => Object.values(AssetType).filter((type) => wordsOf(type).includes(word));

const offeringsNamed = (word: string) => {
	const name = word === "rental" || word === "lease" ? "rent" : word;
	return Object.values(OfferingType).filter((offering) => wordsOf(offering).includes(name));
};

const matchesWord = (typed: string): Prisma.ListingWhereInput => {
	const word = singular(typed);
	const has = { contains: word, mode: "insensitive" } as const;
	// In running text only at the start of a word: "art" must not find "apartment".
	const inText = (field: "title" | "description"): Prisma.ListingWhereInput[] => [
		{ [field]: { startsWith: word, mode: "insensitive" } },
		{ [field]: { contains: ` ${word}`, mode: "insensitive" } },
	];

	// A word for a kind of asset or deal means just that, not every text that mentions it.
	const categories = (Object.keys(CATEGORY_WORDS) as CompanyCategory[]).filter((category) =>
		CATEGORY_WORDS[category].includes(word),
	);
	const assetTypes = typesNamed(word);
	const offeringTypes = offeringsNamed(word);
	if (categories.length || assetTypes.length || offeringTypes.length) {
		return {
			OR: [
				{ category: { in: categories } },
				{ assetType: { in: assetTypes } },
				{ offeringType: { in: offeringTypes } },
				...inText("title"),
			],
		};
	}

	return {
		OR: [
			...inText("description"),
			...(/^(19|20)\d\d$/.test(word) ? isFromYear({ min: Number(word), max: Number(word) }) : []),
			{ title: has },
			{ publicRef: has },
			{ area: has },
			{ city: has },
			{ company: { name: has } },
			{ realEstateListing: { OR: [{ community: has }, { emirate: has }, { developer: has }] } },
			{ carListing: { OR: [{ make: has }, { model: has }, { variant: has }, { exteriorColor: has }] } },
			{ yachtListing: { OR: [{ builder: has }, { model: has }, { homePort: has }] } },
			{ privateAviationListing: { OR: [{ manufacturer: has }, { model: has }] } },
			{ collectibleListing: { OR: [{ makerOrArtist: has }, { referenceNumber: has }] } },
		],
	};
};

const matchesSearch = (search: string): Prisma.ListingWhereInput[] => {
	// A reference is one word; its parts would find every listing of the category.
	const reference = search.match(/\bmdb-[a-z]{2}-\d+\b/i)?.[0];
	if (reference) return [{ publicRef: reference.toUpperCase() }];
	return search
		.toLowerCase()
		.split(/[^\p{L}\p{N}.]+/u)
		.filter((word) => word && !FILLER_WORDS.has(word))
		.slice(0, MAX_WORDS)
		.map(matchesWord);
};

// ─── The whole filter ────────────────────────────────────────

/** Prisma's condition for the listings on the website that fit the filters. */
export const publicListingsWhere = async (filters: PublicListingFilters): Promise<Prisma.ListingWhereInput> => {
	const all: Prisma.ListingWhereInput[] = [ON_WEBSITE];
	const { category, assetTypes, offeringTypes, area, brands, excludeId, search } = filters;
	if (category) all.push({ category });
	if (assetTypes) all.push({ assetType: { in: assetTypes } });
	if (offeringTypes) all.push({ offeringType: { in: offeringTypes } });
	if (area) all.push({ area: { contains: area, mode: "insensitive" } });
	if (brands) all.push({ OR: brands.flatMap(isBrand) });
	if (excludeId) all.push({ id: { not: excludeId } });
	if (search) all.push(...matchesSearch(search));
	if (filters.price) all.push(isPriced(filters.price));
	if (filters.minBedrooms) all.push({ realEstateListing: { bedrooms: { gte: filters.minBedrooms } } });
	if (filters.size) all.push({ realEstateListing: { builtUpArea: within(filters.size) } });
	if (filters.year) all.push({ OR: isFromYear(filters.year) });
	if (filters.length) all.push({ yachtListing: { lengthFt: within(filters.length) } });
	if (filters.minRange) all.push({ privateAviationListing: { rangeNm: { gte: filters.minRange } } });
	if (filters.features) all.push({ id: { in: await propertiesWith(filters.features) } });
	return { AND: all };
};

/** The brands that have a listing on the website, for the brand filter. */
export const getPublicBrands = async (category: CompanyCategory): Promise<string[]> => {
	const listings = await prisma.listing.findMany({
		where: { ...ON_WEBSITE, category },
		select: {
			carListing: { select: { make: true } },
			yachtListing: { select: { builder: true } },
			privateAviationListing: { select: { manufacturer: true } },
		},
	});
	const byName = new Map<string, string>();
	for (const { carListing, yachtListing, privateAviationListing } of listings) {
		const brand = (carListing?.make ?? yachtListing?.builder ?? privateAviationListing?.manufacturer)?.trim();
		if (brand && !byName.has(brand.toLowerCase())) byName.set(brand.toLowerCase(), brand);
	}
	return [...byName.values()].sort((a, b) => a.localeCompare(b));
};
