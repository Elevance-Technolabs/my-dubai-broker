import type { Request, Response } from "express";
import { ApprovalStatus, PublicationStatus } from "../../../generated/prisma/client.js";
import { isPlatformStaff, isReviewerOnly } from "../../middleware/permissions.js";
import { AppError } from "../../utils/AppError.js";
import { parsePage } from "../../utils/pagination.js";
import {
	companyIdOf,
	queryDate,
	queryListOf,
	queryNumber,
	queryOneOf,
	queryRange,
	queryText,
	queryTexts,
	requesterOf,
	sendCsv,
} from "../../utils/request.js";
import { sendSuccess } from "../../utils/response.js";
import { refreshListingScores } from "../scoring/scoring.service.js";
import { getDevelopers } from "./developers.js";
import {
	type AdminListingQuery,
	addListingNote,
	exportAdminListingsCsv,
	getAdminListingTable,
	setListingReviewer,
} from "./listings.admin.js";
import { ASSET_TYPES, CATEGORIES, OFFERING_TYPES } from "./listings.constants.js";
import { confirmAvailability, getListingInsights } from "./listings.insights.js";
import { approvePermit, getListingPermits, rejectPermit, submitPermit } from "./listings.permits.js";
import * as publication from "./listings.publication.js";
import * as queries from "./listings.queries.js";
import * as review from "./listings.review.js";
import { FEATURES, getPublicBrands } from "./listings.search.js";
import * as listings from "./listings.service.js";
import { LISTING_STATES } from "./listings.states.js";

const APPROVAL_STATUSES = Object.values(ApprovalStatus);
const PUBLICATION_STATUSES = Object.values(PublicationStatus);

const idOf = (req: Request) => req.params.id as string;
const reasonOf = (req: Request): string | undefined =>
	typeof req.body?.reason === "string" ? req.body.reason : undefined;

/** Scores update after the response; it logs its own errors, and the Insights tab refreshes stale ones. */
const refreshScoresLater = (listingId: string) => void refreshListingScores(listingId);

const stateAndSearchOf = (req: Request) => ({
	state: queryOneOf(req, "state", LISTING_STATES),
	search: queryText(req, "search"),
});

// ─── Company listings ────────────────────────────────────────

export const createListingHandler = async (req: Request, res: Response) => {
	const listing = await listings.createListing(req.user.id, req.body);
	refreshScoresLater(listing.id);
	sendSuccess(res, listing, "Listing created successfully", 201);
};

export const getCompanyListingsHandler = async (req: Request, res: Response) => {
	// Platform staff belong to no company and see every listing; everyone else needs one.
	const companyId = isPlatformStaff(req.user.role) ? undefined : companyIdOf(req);
	const result = await queries.getListings(parsePage(req.query, 10), {
		approvalStatus: queryOneOf(req, "approvalStatus", APPROVAL_STATUSES),
		publicationStatus: queryOneOf(req, "publicationStatus", PUBLICATION_STATUSES),
		category: queryOneOf(req, "category", CATEGORIES),
		companyId,
		creatorId: queryText(req, "creatorId"),
		...stateAndSearchOf(req),
	});
	sendSuccess(res, result);
};

export const getMyListingsHandler = async (req: Request, res: Response) => {
	sendSuccess(
		res,
		await queries.getListings(parsePage(req.query, 20), { creatorId: req.user.id, ...stateAndSearchOf(req) }),
	);
};

export const getListingByIdHandler = async (req: Request, res: Response) => {
	const listing = await queries.getListingById(idOf(req), requesterOf(req), {
		withPending: req.query.pending === "true",
	});
	if (!listing) throw new AppError("Listing not found", 404);
	sendSuccess(res, listing);
};

export const updateListingHandler = async (req: Request, res: Response) => {
	const listing = await listings.updateListing(idOf(req), req.body, requesterOf(req));
	refreshScoresLater(idOf(req));
	sendSuccess(res, listing, "Listing updated successfully");
};

export const submitListingHandler = async (req: Request, res: Response) => {
	const listing = await publication.submitListing(idOf(req), requesterOf(req));
	refreshScoresLater(idOf(req));
	sendSuccess(res, listing, "Listing submitted for review");
};

export const pauseListingHandler = async (req: Request, res: Response) => {
	await publication.pauseListing(idOf(req), requesterOf(req));
	refreshScoresLater(idOf(req));
	sendSuccess(res, null, "Listing paused");
};

export const unpublishListingHandler = async (req: Request, res: Response) => {
	await publication.unpublishListing(idOf(req), requesterOf(req), reasonOf(req));
	refreshScoresLater(idOf(req));
	sendSuccess(res, null, "Listing unpublished");
};

export const soldOutListingHandler = async (req: Request, res: Response) => {
	await publication.markListingSoldOut(idOf(req), requesterOf(req), reasonOf(req));
	refreshScoresLater(idOf(req));
	sendSuccess(res, null, "Listing marked as sold out");
};

export const republishListingHandler = async (req: Request, res: Response) => {
	const listing = await publication.requestRepublish(idOf(req), requesterOf(req));
	sendSuccess(res, listing, "Sent for review. The listing goes live once it is approved.");
};

export const deleteListingHandler = async (req: Request, res: Response) => {
	await publication.deleteListing(idOf(req), requesterOf(req), reasonOf(req));
	// A deleted listing has no score to show; only the other listings' positions change.
	refreshScoresLater(idOf(req));
	sendSuccess(res, null, "Listing deleted");
};

export const getListingInsightsHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await getListingInsights(idOf(req), requesterOf(req)));
};

export const confirmAvailabilityHandler = async (req: Request, res: Response) => {
	const availability = await confirmAvailability(idOf(req), requesterOf(req), req.body?.isAvailable !== false);
	sendSuccess(res, availability, "Availability updated");
};

export const getDevelopersHandler = async (_req: Request, res: Response) => {
	sendSuccess(res, await getDevelopers());
};

// ─── Real Estate permit ──────────────────────────────────────

export const getListingPermitsHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await getListingPermits(idOf(req), requesterOf(req)));
};

export const submitPermitHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await submitPermit(idOf(req), requesterOf(req), req.body), "Permit sent for review", 201);
};

export const approvePermitHandler = async (req: Request, res: Response) => {
	await approvePermit(idOf(req), req.user.id);
	refreshScoresLater(idOf(req)); // back on the website
	sendSuccess(res, null, "Permit approved");
};

export const rejectPermitHandler = async (req: Request, res: Response) => {
	await rejectPermit(idOf(req), req.user.id, req.body.reason);
	sendSuccess(res, null, "Permit rejected");
};

// ─── Platform review ─────────────────────────────────────────

/** The admin table's filters; only known values reach the database, anything else means "all". */
const adminListingQuery = (req: Request): AdminListingQuery => ({
	// A platform reviewer only sees listings assigned to them.
	assignedTo: isReviewerOnly(req.user.role) ? req.user.id : undefined,
	page: queryNumber(req, "page"),
	limit: queryNumber(req, "limit"),
	search: queryText(req, "search"),
	category: queryOneOf(req, "category", CATEGORIES),
	offeringType: queryOneOf(req, "offeringType", OFFERING_TYPES),
	assetType: queryOneOf(req, "assetType", ASSET_TYPES),
	companyId: queryText(req, "companyId"),
	creatorId: queryText(req, "creatorId"),
	reviewerId: queryText(req, "reviewerId"),
	approvalStatus: queryOneOf(req, "approvalStatus", APPROVAL_STATUSES),
	publicationStatus: queryOneOf(req, "publicationStatus", PUBLICATION_STATUSES),
	flagged: req.query.flagged === "true",
	scoreMin: queryNumber(req, "scoreMin"),
	scoreMax: queryNumber(req, "scoreMax"),
	dateFrom: queryDate(req, "dateFrom"),
	dateTo: queryDate(req, "dateTo", true),
	sort: queryText(req, "sort"),
	queue: req.query.queue === "true",
	listingId: queryText(req, "listing"),
});

export const getAdminListingsHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await getAdminListingTable(adminListingQuery(req)));
};

export const exportAdminListingsHandler = async (req: Request, res: Response) => {
	sendCsv(res, "listings", await exportAdminListingsCsv(adminListingQuery(req)));
};

export const setListingReviewerHandler = async (req: Request, res: Response) => {
	const reviewer = await setListingReviewer(idOf(req), req.body.reviewerId ?? null, req.user.id);
	sendSuccess(res, reviewer, "Reviewer updated");
};

export const addListingNoteHandler = async (req: Request, res: Response) => {
	const note = await addListingNote(idOf(req), req.body.body, req.body.isInternal !== false, req.user.id);
	sendSuccess(res, note, "Note added", 201);
};

export const updateApprovalStatusHandler = async (req: Request, res: Response) => {
	const { status, rejectionReason, internalNote, reason } = req.body;
	const listing = await review.updateApprovalStatus(idOf(req), status, req.user.id, {
		rejectionReason,
		internalNote,
		reason,
	});
	refreshScoresLater(idOf(req));
	sendSuccess(res, listing, "Listing approval status updated");
};

export const setAgentPhoneHandler = async (req: Request, res: Response) => {
	const { blocked } = req.body;
	const listing = await review.setAgentPhoneBlocked(idOf(req), blocked, req.user.id);
	sendSuccess(res, listing, blocked ? "Agent number hidden" : "Agent number allowed");
};

export const approvePendingChangesHandler = async (req: Request, res: Response) => {
	await review.approvePendingChanges(idOf(req), req.user.id, reasonOf(req));
	refreshScoresLater(idOf(req));
	sendSuccess(res, null, "Changes approved");
};

export const rejectPendingChangesHandler = async (req: Request, res: Response) => {
	await review.rejectPendingChanges(idOf(req), req.user.id, reasonOf(req) ?? "");
	sendSuccess(res, null, "Changes rejected");
};

// ─── Public website ──────────────────────────────────────────

/** The category asked for; one that does not exist is a 400. */
const publicCategoryOf = (req: Request) => {
	// The website once sent categoryType.
	const asked = queryText(req, "category") ?? queryText(req, "categoryType");
	const category = CATEGORIES.find((value) => value === asked);
	if (asked && !category) throw new AppError("Unknown listing category.", 400);
	return category;
};

export const getPublicListingsHandler = async (req: Request, res: Response) => {
	const result = await queries.getPublicListings(parsePage(req.query, 10), {
		category: publicCategoryOf(req),
		assetTypes: queryListOf(req, "assetType", ASSET_TYPES),
		offeringTypes: queryListOf(req, "offeringType", OFFERING_TYPES),
		area: queryText(req, "area"),
		brands: queryTexts(req, "brand"),
		excludeId: queryText(req, "excludeId"),
		search: queryText(req, "search"),
		price: queryRange(req, "minPrice", "maxPrice"),
		minBedrooms: queryNumber(req, "minBedrooms"),
		size: queryRange(req, "minSize", "maxSize"),
		year: queryRange(req, "minYear", "maxYear"),
		length: queryRange(req, "minLength", "maxLength"),
		minRange: queryNumber(req, "minRange"),
		features: queryListOf(req, "features", FEATURES),
	});
	sendSuccess(res, result);
};

export const getPublicBrandsHandler = async (req: Request, res: Response) => {
	const category = publicCategoryOf(req);
	if (!category) throw new AppError("Choose a listing category.", 400);
	sendSuccess(res, await getPublicBrands(category));
};

export const getPublicListingByIdHandler = async (req: Request, res: Response) => {
	const listing = await queries.getPublicListing(idOf(req));
	if (!listing) throw new AppError("Listing not found", 404);
	sendSuccess(res, listing);
};
