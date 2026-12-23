import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requirePlatformStaff } from "../../middleware/permissions.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
	decideClaimHandler,
	evidenceLinkHandler,
	getClaimHandler,
	listCompanyClaimsHandler,
	reviewQueueHandler,
	submitClaimHandler,
	updateClaimHandler,
} from "./deals.controller.js";
import { decideClaimSchema, submitClaimSchema, updateClaimSchema } from "./deals.validation.js";

/** Verified MDB-generated transactions: companies report, the platform verifies. */
const router: Router = Router();

router.use(requireAuth);

// Platform review queue (before /:id so "review" is not read as an id).
router.get("/review", requirePlatformStaff, asyncHandler(reviewQueueHandler));

router.get("/", asyncHandler(listCompanyClaimsHandler));
router.post("/", validate({ body: submitClaimSchema }), asyncHandler(submitClaimHandler));
router.get("/:id", asyncHandler(getClaimHandler));
router.put("/:id", validate({ body: updateClaimSchema }), asyncHandler(updateClaimHandler));
router.get("/:id/evidence/:index", asyncHandler(evidenceLinkHandler));
router.post(
	"/:id/decision",
	requirePlatformStaff,
	validate({ body: decideClaimSchema }),
	asyncHandler(decideClaimHandler),
);

export default router;
