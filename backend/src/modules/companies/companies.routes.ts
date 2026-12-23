import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requireCapability, requireCompanyOwnerOrManager } from "../../middleware/permissions.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { HOUR_MS } from "../../utils/time.js";
import {
	deactivateUserHandler,
	getCompanyDashboardHandler,
	getCompanyUsersHandler,
	getMyCompanyHandler,
	getOnboardingStatusHandler,
	getTeamMemberProfileHandler,
	reactivateUserHandler,
	resubmitRegistrationHandler,
	updateOnboardingHandler,
	updateUserPermissionsHandler,
} from "./companies.controller.js";
import { onboardingSchema, resubmitRegistrationSchema, updateUserPermissionsSchema } from "./companies.validation.js";

const router: Router = Router();

router.get("/onboarding/status", asyncHandler(getOnboardingStatusHandler));
router.get("/me", requireAuth, asyncHandler(getMyCompanyHandler));
router.get("/me/dashboard", requireAuth, asyncHandler(getCompanyDashboardHandler));
// Owner updates the registration after the platform asked for changes.
router.put(
	"/me/registration",
	requireAuth,
	validate({ body: resubmitRegistrationSchema }),
	asyncHandler(resubmitRegistrationHandler),
);

router.post(
	"/onboarding",
	rateLimit(10, HOUR_MS),
	validate({ body: onboardingSchema }),
	asyncHandler(updateOnboardingHandler),
);

// The team list and each member's profile: owner and managers (read only).
// Deactivating and changing permissions stay owner-only (team.* capabilities).
router.get("/me/users", requireAuth, requireCompanyOwnerOrManager, asyncHandler(getCompanyUsersHandler));
router.get(
	"/me/users/:userId/profile",
	requireAuth,
	requireCompanyOwnerOrManager,
	asyncHandler(getTeamMemberProfileHandler),
);
router.post(
	"/me/users/:userId/deactivate",
	requireAuth,
	requireCapability("team.deactivate_users"),
	asyncHandler(deactivateUserHandler),
);
router.post(
	"/me/users/:userId/reactivate",
	requireAuth,
	requireCapability("team.deactivate_users"),
	asyncHandler(reactivateUserHandler),
);
router.patch(
	"/me/users/:userId/permissions",
	requireAuth,
	requireCapability("team.set_permissions"),
	validate({ body: updateUserPermissionsSchema }),
	asyncHandler(updateUserPermissionsHandler),
);

export default router;
