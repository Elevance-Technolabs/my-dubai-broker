import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
	badgesHandler,
	listNotificationsHandler,
	markAllReadHandler,
	markReadHandler,
} from "./notifications.controller.js";

const router: Router = Router();

router.use(requireAuth);
router.get("/", asyncHandler(listNotificationsHandler));
router.get("/badges", asyncHandler(badgesHandler));
router.post("/read-all", asyncHandler(markAllReadHandler));
router.patch("/:id/read", asyncHandler(markReadHandler));

export default router;
