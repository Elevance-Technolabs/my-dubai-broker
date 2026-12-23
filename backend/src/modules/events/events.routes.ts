import { Router } from "express";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { HOUR_MS } from "../../utils/time.js";
import { trackEventsHandler } from "./events.controller.js";
import { trackEventsSchema } from "./events.validation.js";

/**
 * Public performance tracking (plan Section 16). The website sends
 * impressions, detail views and contact clicks here. Views by platform
 * staff or by the listing's own company are stored but flagged so they
 * never count, and a repeated view from the same browser session within
 * 30 minutes is ignored.
 */
const router: Router = Router();

router.post("/", rateLimit(300, HOUR_MS), validate({ body: trackEventsSchema }), asyncHandler(trackEventsHandler));

export default router;
