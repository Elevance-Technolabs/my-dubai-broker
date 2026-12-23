import { toNodeHandler } from "better-auth/node";
import { Router } from "express";
import { forgetSessionKey, sessionKeyOf } from "./lib/accessCache.js";
import { auth } from "./lib/auth.js";
import { rateLimit } from "./middleware/rateLimit.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import companiesRouter from "./modules/companies/companies.routes.js";
import dealsRouter from "./modules/deals/deals.routes.js";
import eventsRouter from "./modules/events/events.routes.js";
import invitationsRouter from "./modules/invitations/invitations.routes.js";
import leadsRouter from "./modules/leads/leads.routes.js";
import listingsRouter from "./modules/listings/listings.routes.js";
import notificationsRouter from "./modules/notifications/notifications.routes.js";
import profileRouter from "./modules/profile/profile.routes.js";
import uploadsRouter from "./modules/uploads/uploads.routes.js";
import { MINUTE_MS } from "./utils/time.js";

const router: Router = Router();

router.use("/admin", adminRouter);
router.use("/companies", companiesRouter);
// All /auth/* traffic (sign-in, sign-up, sign-out, session, password
// reset, email verification) goes through better-auth's own handler —
// there is no custom wrapper around it.
router.all(
	/^\/auth\/.*/,
	rateLimit(20, 15 * MINUTE_MS),
	// Sign-out, revoking sessions, password changes: forget the cached session.
	(req, _res, next) => {
		if (req.method !== "GET") forgetSessionKey(sessionKeyOf(req.headers));
		next();
	},
	toNodeHandler(auth),
);
router.use("/invitations", invitationsRouter);
router.use("/leads", leadsRouter);
router.use("/profile", profileRouter);
router.use("/listings", listingsRouter);
router.use("/uploads", uploadsRouter);
router.use("/events", eventsRouter);
router.use("/notifications", notificationsRouter);
router.use("/deals", dealsRouter);

export default router;
