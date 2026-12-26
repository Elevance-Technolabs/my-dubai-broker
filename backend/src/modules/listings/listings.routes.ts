import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requireAssignedToReviewer, requireCapability, requirePlatformStaff } from "../../middleware/permissions.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
	addListingNoteHandler,
	approvePendingChangesHandler,
	approvePermitHandler,
	confirmAvailabilityHandler,
	createListingHandler,
	deleteListingHandler,
	exportAdminListingsHandler,
	getAdminListingsHandler,
	getCompanyListingsHandler,
	getDevelopersHandler,
	getListingByIdHandler,
	getListingInsightsHandler,
	getListingPermitsHandler,
	getMyListingsHandler,
	getPublicBrandsHandler,
	getPublicListingByIdHandler,
	getPublicListingsHandler,
	pauseListingHandler,
	rejectPendingChangesHandler,
	rejectPermitHandler,
	republishListingHandler,
	setAgentPhoneHandler,
	setListingReviewerHandler,
	soldOutListingHandler,
	submitListingHandler,
	submitPermitHandler,
	unpublishListingHandler,
	updateApprovalStatusHandler,
	updateListingHandler,
} from "./listings.controller.js";
import {
	addReviewNoteSchema,
	confirmAvailabilitySchema,
	createListingSchema,
	getListingsQuerySchema,
	getPublicListingsQuerySchema,
	permitSchema,
	rejectPermitSchema,
	setAgentPhoneSchema,
	setReviewerSchema,
	updateApprovalStatusSchema,
	updateListingSchema,
} from "./listings.validation.js";

const router: Router = Router();

// ─── Public (no auth required) ───────────────────────────────

router.get("/public", validate({ query: getPublicListingsQuerySchema }), asyncHandler(getPublicListingsHandler));

router.get("/public/brands", asyncHandler(getPublicBrandsHandler));

router.get("/public/:id", asyncHandler(getPublicListingByIdHandler));

// ─── Agent / Company member routes ───────────────────────────

// Real Estate Developer dropdown (the list is maintained by the Super Admin).
router.get("/developers", requireAuth, asyncHandler(getDevelopersHandler));

router.post(
	"/",
	requireAuth,
	requireCapability("listings.create_draft"),
	validate({ body: createListingSchema }),
	asyncHandler(createListingHandler),
);

router.get("/my-listings", requireAuth, asyncHandler(getMyListingsHandler));

// Company-scoped listing list (owners and managers see all; agents see their own)
router.get("/", requireAuth, validate({ query: getListingsQuerySchema }), asyncHandler(getCompanyListingsHandler));

// Edit an existing listing's fields (core + category-specific details)
router.put(
	"/:id",
	requireAuth,
	requireCapability("listings.edit"),
	validate({ body: updateListingSchema }),
	asyncHandler(updateListingHandler),
);

// Submit a draft for platform review
router.post(
	"/:id/submit",
	requireAuth,
	requireCapability("listings.submit_to_platform"),
	asyncHandler(submitListingHandler),
);

// Pause a live listing
router.post("/:id/pause", requireAuth, requireCapability("listings.pause"), asyncHandler(pauseListingHandler));

// Company: take a live listing off the website, mark it sold out, or ask to
// publish it again (that goes to review before it is live).
router.post("/:id/unpublish", requireAuth, requireCapability("listings.pause"), asyncHandler(unpublishListingHandler));
router.post("/:id/sold-out", requireAuth, requireCapability("listings.pause"), asyncHandler(soldOutListingHandler));
router.post("/:id/republish", requireAuth, requireCapability("listings.pause"), asyncHandler(republishListingHandler));

// Delete a listing (kept as history; see deleteListing)
router.delete("/:id", requireAuth, requireCapability("listings.delete"), asyncHandler(deleteListingHandler));

// ─── Admin routes ────────────────────────────────────────────

// Platform-wide listing table and approval queue (?queue=true), admin only
router.get("/admin", requireAuth, requirePlatformStaff, asyncHandler(getAdminListingsHandler));
router.get("/admin/export", requireAuth, requirePlatformStaff, asyncHandler(exportAdminListingsHandler));

router.patch(
	"/:id/reviewer",
	requireAuth,
	requirePlatformStaff,
	requireCapability("admin.assign_reviewers"),
	validate({ body: setReviewerSchema }),
	asyncHandler(setListingReviewerHandler),
);

router.post(
	"/:id/notes",
	requireAuth,
	requirePlatformStaff,
	requireAssignedToReviewer("listing"),
	validate({ body: addReviewNoteSchema }),
	asyncHandler(addListingNoteHandler),
);

// Approve / reject / request changes (admin)
router.patch(
	"/:id/approval",
	requireAuth,
	requirePlatformStaff,
	requireAssignedToReviewer("listing"),
	validate({ body: updateApprovalStatusSchema }),
	asyncHandler(updateApprovalStatusHandler),
);

// Hide a listing's agent number from the website, or allow it again
router.patch(
	"/:id/agent-phone",
	requireAuth,
	requirePlatformStaff,
	requireAssignedToReviewer("listing"),
	requireCapability("admin.approve_listings"),
	validate({ body: setAgentPhoneSchema }),
	asyncHandler(setAgentPhoneHandler),
);

// Edits to an approved listing, held for review
router.post(
	"/:id/changes/approve",
	requireAuth,
	requirePlatformStaff,
	requireAssignedToReviewer("listing"),
	requireCapability("admin.approve_listings"),
	asyncHandler(approvePendingChangesHandler),
);
router.post(
	"/:id/changes/reject",
	requireAuth,
	requirePlatformStaff,
	requireAssignedToReviewer("listing"),
	requireCapability("admin.approve_listings"),
	asyncHandler(rejectPendingChangesHandler),
);

// Real Estate permit: the company sends a new one (renewal), the listing's
// reviewer or a super admin approves or rejects it. Company and staff can view
// it; it is never public.
router.get("/:id/permit", requireAuth, requireAssignedToReviewer("listing"), asyncHandler(getListingPermitsHandler));
router.post(
	"/:id/permit",
	requireAuth,
	requireCapability("listings.edit"),
	validate({ body: permitSchema }),
	asyncHandler(submitPermitHandler),
);
router.post(
	"/:id/permit/approve",
	requireAuth,
	requirePlatformStaff,
	requireAssignedToReviewer("listing"),
	requireCapability("admin.approve_listings"),
	asyncHandler(approvePermitHandler),
);
router.post(
	"/:id/permit/reject",
	requireAuth,
	requirePlatformStaff,
	requireAssignedToReviewer("listing"),
	requireCapability("admin.approve_listings"),
	validate({ body: rejectPermitSchema }),
	asyncHandler(rejectPermitHandler),
);

// Legacy compat: kept for existing frontend calls
router.patch(
	"/:id/status",
	requireAuth,
	requirePlatformStaff,
	requireAssignedToReviewer("listing"),
	validate({ body: updateApprovalStatusSchema }),
	asyncHandler(updateApprovalStatusHandler),
);

// ─── Detail (any authenticated user can view a listing) ──────

router.get("/:id/insights", requireAuth, requireAssignedToReviewer("listing"), asyncHandler(getListingInsightsHandler));

// Confirm (or withdraw) availability — keeps the listing fresh in search
router.post(
	"/:id/availability",
	requireAuth,
	requireCapability("listings.edit"),
	validate({ body: confirmAvailabilitySchema }),
	asyncHandler(confirmAvailabilityHandler),
);

router.get("/:id", requireAuth, requireAssignedToReviewer("listing"), asyncHandler(getListingByIdHandler));

export default router;
