import { type AssetType, CompanyCategory, Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { CategoryDetails } from "./listings.types.js";

const CATEGORY_ASSET_TYPES: Record<CompanyCategory, AssetType[]> = {
	REAL_ESTATE: ["APARTMENT", "VILLA", "TOWNHOUSE", "PENTHOUSE", "OFFICE", "RETAIL", "WAREHOUSE", "LAND"],
	CARS: ["SEDAN", "SUV", "SPORTS_CAR", "CONVERTIBLE", "TRUCK", "VAN", "MOTORCYCLE"],
	YACHTS: ["MOTOR_YACHT", "SAILING_YACHT", "SUPER_YACHT", "SPEED_BOAT", "CATAMARAN"],
	PRIVATE_AVIATION: ["JET", "HELICOPTER", "TURBOPROP"],
	COLLECTIBLES: ["WATCH", "ART", "JEWELLERY", "HANDBAG", "WINE_SPIRITS", "COINS_STAMPS", "OTHER_COLLECTIBLE"],
} as Record<CompanyCategory, AssetType[]>;

export const assertAssetTypeFits = (category: CompanyCategory, assetType: AssetType) => {
	if (!CATEGORY_ASSET_TYPES[category]?.includes(assetType)) {
		throw new AppError(`Asset type ${assetType} does not belong to category ${category}`, 400);
	}
};

// The columns each category's detail record has (generated from the schema).
const DETAIL_FIELDS: Record<CompanyCategory, Set<string>> = {
	REAL_ESTATE: new Set(Object.values(Prisma.RealEstateListingScalarFieldEnum)),
	CARS: new Set(Object.values(Prisma.CarListingScalarFieldEnum)),
	YACHTS: new Set(Object.values(Prisma.YachtListingScalarFieldEnum)),
	PRIVATE_AVIATION: new Set(Object.values(Prisma.PrivateAviationListingScalarFieldEnum)),
	COLLECTIBLES: new Set(Object.values(Prisma.CollectibleListingScalarFieldEnum)),
};
const DETAIL_DATE_FIELDS = new Set(["lastInspectionDate"]);

/**
 * Keeps only real detail columns for the category and tidies values:
 * empty text becomes empty, dates become dates, lists lose blanks and
 * duplicates. An unknown field would otherwise fail the whole save.
 */
export const cleanCategoryDetails = (category: CompanyCategory, details: CategoryDetails) => {
	const allowed = DETAIL_FIELDS[category];
	const clean: CategoryDetails = {};
	for (const [key, raw] of Object.entries(details ?? {})) {
		if (!allowed?.has(key) || key === "id" || key === "listingId" || raw === undefined) continue;
		let value = raw;
		if (typeof value === "string") {
			value = value.trim();
			if (value === "") value = null;
		}
		if (Array.isArray(value)) {
			value = [...new Set(value.map((v) => String(v).trim()).filter(Boolean))];
		}
		if (DETAIL_DATE_FIELDS.has(key) && value !== null) {
			const date = new Date(String(value));
			if (Number.isNaN(date.getTime())) throw new AppError(`${key} is not a valid date`, 400);
			value = date;
		}
		clean[key] = value;
	}
	return clean;
};

// Attaches the category-specific sub-record in the same transaction
export async function attachCategoryDetails(
	tx: Prisma.TransactionClient,
	listingId: string,
	category: CompanyCategory,
	details: CategoryDetails,
) {
	// Category-specific details are validated by the caller (dynamic per-category
	// schema, see plan Section 10) — Prisma's required-field typing can't express that here.
	details = cleanCategoryDetails(category, details);
	switch (category) {
		case CompanyCategory.REAL_ESTATE:
			await tx.realEstateListing.create({
				data: {
					listingId,
					...details,
				} as Prisma.RealEstateListingUncheckedCreateInput,
			});
			break;
		case CompanyCategory.CARS:
			await tx.carListing.create({
				data: {
					listingId,
					...details,
				} as Prisma.CarListingUncheckedCreateInput,
			});
			break;
		case CompanyCategory.YACHTS:
			await tx.yachtListing.create({
				data: {
					listingId,
					...details,
				} as Prisma.YachtListingUncheckedCreateInput,
			});
			break;
		case CompanyCategory.PRIVATE_AVIATION:
			await tx.privateAviationListing.create({
				data: {
					listingId,
					...details,
				} as Prisma.PrivateAviationListingUncheckedCreateInput,
			});
			break;
		case CompanyCategory.COLLECTIBLES:
			await tx.collectibleListing.create({
				data: {
					listingId,
					...details,
				} as Prisma.CollectibleListingUncheckedCreateInput,
			});
			break;
	}
}

// Updates (or creates, if missing) the category-specific sub-record — same
// "trust the caller's per-category validation" contract as attachCategoryDetails.
// Not a Prisma upsert: that validates the create half too, so a partial
// update (e.g. only bedrooms) would fail for lack of the required fields.
export async function upsertCategoryDetails(
	tx: Prisma.TransactionClient,
	listingId: string,
	category: CompanyCategory,
	details: CategoryDetails,
) {
	const model = {
		[CompanyCategory.REAL_ESTATE]: tx.realEstateListing,
		[CompanyCategory.CARS]: tx.carListing,
		[CompanyCategory.YACHTS]: tx.yachtListing,
		[CompanyCategory.PRIVATE_AVIATION]: tx.privateAviationListing,
		[CompanyCategory.COLLECTIBLES]: tx.collectibleListing,
	}[category] as unknown as {
		findUnique: (args: object) => Promise<unknown>;
		update: (args: object) => Promise<unknown>;
		create: (args: object) => Promise<unknown>;
	};
	if (!model) return;
	details = cleanCategoryDetails(category, details);
	const existing = await model.findUnique({
		where: { listingId },
		select: { id: true },
	});
	if (existing) await model.update({ where: { listingId }, data: details });
	else await model.create({ data: { listingId, ...details } });
}
