import { z } from "zod";

// Forms submit untouched optional fields as "" — treat that as "not provided".
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

import {
	ApprovalStatus,
	AssetType,
	CompanyCategory,
	Currency,
	OfferingType,
	PublicationStatus,
} from "../../../generated/prisma/enums.js";
import { MAX_LISTING_PHOTOS } from "../uploads/uploads.validation.js";

// ─── Pagination ──────────────────────────────────────────────

export const paginationSchema = z.object({
	page: z
		.string()
		.optional()
		.transform((v) => (v ? Number(v) : 1)),
	limit: z
		.string()
		.optional()
		.transform((v) => (v ? Math.min(Number(v), 100) : 10)),
});

// ─── Real Estate permit ──────────────────────────────────────

/** A permit: its number, the uploaded PDF and its last valid day (YYYY-MM-DD). */
export const permitSchema = z.object({
	number: z
		.string("Permit number is required")
		.trim()
		.min(1, "Permit number is required")
		.max(100, "Permit number must be at most 100 characters"),
	documentUploadId: z.string("Upload the permit document").uuid("Upload the permit document"),
	expiresOn: z.string("Permit end date is required").regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the permit end date"),
});

export const rejectPermitSchema = z.object({
	reason: z
		.string({ error: "Reason is required" })
		.trim()
		.min(3, "Reason must be at least 3 characters")
		.max(1000, "Reason must be at most 1000 characters"),
});

// ─── Create Listing ──────────────────────────────────────────

export const createListingSchema = z.object({
	// Core
	title: z
		.string("Title is required")
		.min(5, "Title must be at least 5 characters")
		.max(200, "Title must be at most 200 characters"),
	description: z.string("Description is required").min(20, "Description must be at least 20 characters"),
	category: z.enum(CompanyCategory, "Please choose a valid category"),
	assetType: z.enum(AssetType, "Please choose a valid asset type"),
	offeringType: z.enum(OfferingType, "Please choose a valid offering type"),

	// Pricing (at least one price field or priceOnRequest required — validated in service)
	salePrice: z.number("Sale price must be a number").positive("Sale price must be greater than 0").optional(),
	annualRent: z.number("Annual rent must be a number").positive("Annual rent must be greater than 0").optional(),
	monthlyRent: z.number("Monthly rent must be a number").positive("Monthly rent must be greater than 0").optional(),
	dailyRate: z.number("Daily rate must be a number").positive("Daily rate must be greater than 0").optional(),
	charterRate: z.number("Charter rate must be a number").positive("Charter rate must be greater than 0").optional(),
	currency: z.enum(Currency, "Please choose a valid currency").default("AED"),
	priceOnRequest: z.boolean().default(false),
	negotiable: z.boolean().default(false),

	// Location
	country: z.string().optional(),
	city: z.string().optional(),
	area: z.string().optional(),
	address: z.string().optional(),
	hideExactLocation: z.boolean().default(false),
	latitude: z
		.number()
		.min(-90, "Latitude must be between -90 and 90")
		.max(90, "Latitude must be between -90 and 90")
		.nullable()
		.optional(),
	longitude: z
		.number()
		.min(-180, "Longitude must be between -180 and 180")
		.max(180, "Longitude must be between -180 and 180")
		.nullable()
		.optional(),
	operatingBase: z.string().optional(),

	// Contact
	primaryName: z.string().trim().max(100, "Agent name must be at most 100 characters").optional(),
	primaryEmail: z.preprocess(emptyToUndefined, z.string().email("Enter a valid email address").optional()),
	primaryPhone: z.string().optional(),
	showPrimaryPhone: z.boolean().optional(),

	// Media
	photoUploadIds: z
		.array(z.string())
		.max(MAX_LISTING_PHOTOS, `A listing can have at most ${MAX_LISTING_PHOTOS} photos`)
		.default([]),
	// Edits: the current photos to keep.
	existingPhotoKeys: z.array(z.string()).max(MAX_LISTING_PHOTOS).optional(),
	// Display order of all photos (first = cover): `upload:<id>` or an existing photo URL.
	photoOrder: z
		.array(z.string().min(1))
		.max(MAX_LISTING_PHOTOS, `A listing can have at most ${MAX_LISTING_PHOTOS} photos`)
		.optional(),
	videoUrl: z.preprocess(
		emptyToUndefined,
		z.string().url("Video link must be a valid URL (including https://)").optional(),
	),
	vrTourUrl: z.preprocess(
		emptyToUndefined,
		z.string().url("VR tour link must be a valid URL (including https://)").optional(),
	),

	// Internal
	licenseNumber: z.string().optional(),
	internalReferenceCode: z.string().optional(),

	// Category-specific details (flexible, validated per category in service)
	details: z.record(z.string(), z.any()).optional(),

	// Real Estate: the permit (required for Real Estate, checked in the service).
	permit: permitSchema.optional(),
});

// ─── Update Listing ──────────────────────────────────────────

export const updateListingSchema = createListingSchema.partial().omit({
	category: true, // category cannot change after creation (asset type can, within the category)
	permit: true, // a new permit goes to review through POST /listings/:id/permit
});

// ─── Approval Status Update (Admin) ──────────────────────────

export const updateApprovalStatusSchema = z.object({
	status: z.enum(ApprovalStatus),
	rejectionReason: z.string().optional(),
	internalNote: z.string().optional(),
	reason: z.string().optional(),
});

// ─── Admin review (reviewer assignment, notes) ───────────────

export const setReviewerSchema = z.object({
	reviewerId: z.string().min(1).nullable(),
});

export const addReviewNoteSchema = z.object({
	body: z
		.string({ error: "Note is required" })
		.trim()
		.min(2, "Note must be at least 2 characters")
		.max(2000, "Note must be at most 2000 characters"),
	isInternal: z.boolean().optional(),
});

export const setAgentPhoneSchema = z.object({
	blocked: z.boolean("Choose whether the number is hidden"),
});

export const confirmAvailabilitySchema = z.object({
	isAvailable: z.boolean().optional(),
});

// ─── List Listings (Query Params) ────────────────────────────

export const getListingsQuerySchema = paginationSchema.extend({
	companyId: z.string().optional(),
	creatorId: z.string().optional(),
	approvalStatus: z.enum(ApprovalStatus).optional(),
	publicationStatus: z.enum(PublicationStatus).optional(),
	category: z.enum(CompanyCategory).optional(),
});

/** A whole number in a query; no upper limit would let one overflow the database column. */
const wholeNumber = z.coerce.number().int().min(0).max(2_000_000_000).optional();
const amount = z.coerce.number().min(0).max(1e12).optional();

export const getPublicListingsQuerySchema = paginationSchema.extend({
	category: z.enum(CompanyCategory).optional(),
	assetType: z.string().optional(),
	offeringType: z.string().optional(),
	area: z.string().optional(),
	brand: z.string().optional(),
	excludeId: z.string().optional(),
	search: z.string().optional(),
	minPrice: amount,
	maxPrice: amount,
	minBedrooms: wholeNumber,
	minSize: amount,
	maxSize: amount,
	minYear: wholeNumber,
	maxYear: wholeNumber,
	minLength: amount,
	maxLength: amount,
	minRange: wholeNumber,
	features: z.string().optional(),
});
