import type { Request, Response } from "express";
import { optionalUser } from "../../middleware/auth.middleware.js";
import { sendSuccess } from "../../utils/response.js";
import { recordEvents } from "./events.service.js";

export const trackEventsHandler = async (req: Request, res: Response) => {
	const recorded = await recordEvents(req.body.events, await optionalUser(req));
	sendSuccess(res, { recorded }, "Events recorded", 201);
};
