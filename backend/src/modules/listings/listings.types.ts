import type { AssetType, CompanyCategory, Currency, OfferingType } from "../../../generated/prisma/client.js";
import type { PermitInput } from "./listings.permits.js";

/** Category details as sent by the forms; cleaned per category before saving. */
export type CategoryDetails = Record<string, unknown>;

export interface CreateListingData {
	// Core
	title: string;
	description: string;
	category: CompanyCategory;
	assetType: AssetType;
	offeringType: OfferingType;

	// Pricing
	salePrice?: number;
	annualRent?: number;
	monthlyRent?: number;
	dailyRate?: number;
	charterRate?: number;
	currency?: Currency;
	priceOnRequest?: boolean;
	negotiable?: boolean;

	// Location
	country?: string;
	city?: string;
	area?: string;
	address?: string;
	hideExactLocation?: boolean;
	latitude?: number | null;
	longitude?: number | null;
	operatingBase?: string;

	// Contact
	primaryName?: string;
	primaryEmail?: string;
	primaryPhone?: string;
	showPrimaryPhone?: boolean;

	// Media
	photoUploadIds: string[];
	/** Display order of the photos (first = cover); see orderPhotoKeys. */
	photoOrder?: string[];
	videoUrl?: string;
	vrTourUrl?: string;

	// Internal
	licenseNumber?: string;
	internalReferenceCode?: string;

	// Category-specific details (passed through as-is, handled per-category)
	details?: CategoryDetails;

	/** Real Estate only: the listing's permit (it takes the place of the licence number). */
	permit?: PermitInput;
}

export interface UpdateListingData extends Partial<Omit<CreateListingData, "photoUploadIds" | "photoOrder">> {
	photoOrder?: string[];
	existingPhotoKeys?: string[];
	photoUploadIds?: string[];
}

/** Edits to an approved listing, held until a reviewer approves them. */
export type PendingChanges = {
	data: Omit<UpdateListingData, "photoOrder" | "existingPhotoKeys" | "photoUploadIds">;
	/** The full photo list the edit asks for, already uploaded. */
	photoKeys?: string[];
};
