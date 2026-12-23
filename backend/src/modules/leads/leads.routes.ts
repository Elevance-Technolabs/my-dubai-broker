import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requireCapability } from "../../middleware/permissions.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { HOUR_MS } from "../../utils/time.js";
import {
	addLeadActivityHandler,
	assignLeadHandler,
	createLeadHandler,
	getCompanyLeadsHandler,
	getLeadByIdHandler,
	getMyLeadsHandler,
	scheduleFollowUpHandler,
	updateFollowUpHandler,
	updateLeadStageHandler,
} from "./leads.controller.js";
import {
	addLeadActivitySchema,
	assignLeadSchema,
	createLeadSchema,
	scheduleFollowUpSchema,
	updateFollowUpSchema,
	updateLeadStageSchema,
} from "./leads.validation.js";

const router: Router = Router();

// ─── Public capture — no auth, this is what listing enquiry forms call ──

router.post("/", rateLimit(20, HOUR_MS), validate({ body: createLeadSchema }), asyncHandler(createLeadHandler));

// ─── Company-scoped ─────────────────────────────────────────────

router.get("/my-leads", requireAuth, requireCapability("leads.view_own"), asyncHandler(getMyLeadsHandler));

router.get("/", requireAuth, requireCapability("leads.view_all_company"), asyncHandler(getCompanyLeadsHandler));

router.get("/:id", requireAuth, asyncHandler(getLeadByIdHandler));

router.patch(
	"/:id/stage",
	requireAuth,
	validate({ body: updateLeadStageSchema }),
	asyncHandler(updateLeadStageHandler),
);

router.post(
	"/:id/activities",
	requireAuth,
	validate({ body: addLeadActivitySchema }),
	asyncHandler(addLeadActivityHandler),
);

router.post(
	"/:id/assign",
	requireAuth,
	requireCapability("leads.assign"),
	validate({ body: assignLeadSchema }),
	asyncHandler(assignLeadHandler),
);

router.post(
	"/:id/follow-ups",
	requireAuth,
	validate({ body: scheduleFollowUpSchema }),
	asyncHandler(scheduleFollowUpHandler),
);

router.patch(
	"/:id/follow-ups/:followUpId",
	requireAuth,
	validate({ body: updateFollowUpSchema }),
	asyncHandler(updateFollowUpHandler),
);

export default router;
