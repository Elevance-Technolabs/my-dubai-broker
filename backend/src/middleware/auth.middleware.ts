import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";
import { cacheSession, getCachedSession, sessionKeyOf } from "../lib/accessCache.js";
import { auth } from "../lib/auth.js";
import type { SessionUser } from "../types/session.js";
import { sendError } from "../utils/response.js";

export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
	try {
		// The session lookup costs database round trips on every request; a
		// result from the last few seconds is reused (see lib/accessCache.ts).
		const key = sessionKeyOf(req.headers);
		const cached = getCachedSession(key);
		if (cached) {
			req.user = cached.user;
			req.session = cached.session;
			return next();
		}

		const session = await auth.api.getSession({
			headers: fromNodeHeaders(req.headers),
		});
		if (!session?.user) return sendError(res, "Unauthorized: Please log in.", 401);

		const user = session.user as SessionUser;
		cacheSession(key, user, session.session);
		req.user = user;
		req.session = session.session;
		next();
	} catch (error) {
		next(error);
	}
};

/** The visitor's session user on a public route, or null when not signed in. */
export const optionalUser = async (req: Request): Promise<SessionUser | null> => {
	try {
		const session = await auth.api.getSession({
			headers: fromNodeHeaders(req.headers),
		});
		return (session?.user as SessionUser | undefined) ?? null;
	} catch {
		return null;
	}
};
