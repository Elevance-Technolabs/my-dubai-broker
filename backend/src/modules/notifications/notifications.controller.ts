import type { Request, Response } from "express";
import { parsePage } from "../../utils/pagination.js";
import { queryOneOf } from "../../utils/request.js";
import { sendSuccess } from "../../utils/response.js";
import * as notifications from "./notifications.service.js";

export const listNotificationsHandler = async (req: Request, res: Response) => {
	const filter =
		req.query.unreadOnly === "true"
			? "unread"
			: (queryOneOf(req, "filter", notifications.NOTIFICATION_FILTERS) ?? "all");
	sendSuccess(res, await notifications.listNotifications(req.user.id, parsePage(req.query, 20, 50), filter));
};

export const markReadHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await notifications.markRead(req.params.id as string, req.user.id));
};

export const markAllReadHandler = async (req: Request, res: Response) => {
	sendSuccess(res, { updated: await notifications.markAllRead(req.user.id) });
};

export const badgesHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await notifications.getBadges(req.user));
};
