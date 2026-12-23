import type { NextFunction, Request, Response } from "express";
import { env } from "../lib/env.js";
import { AppError } from "../utils/AppError.js";
import { clientIp } from "../utils/clientIp.js";

/** Allows a visitor (by IP address) `maxRequests` per window. Switched on with RATE_LIMIT=on. */
export const rateLimit = (maxRequests: number, windowMs: number) => {
	const hits = new Map<string, { count: number; resetAt: number }>();

	return (req: Request, _res: Response, next: NextFunction) => {
		if (env.RATE_LIMIT !== "on") return next();

		const now = Date.now();
		if (hits.size > 10_000) {
			for (const [key, value] of hits) {
				if (value.resetAt <= now) hits.delete(key);
			}
		}
		const ip = clientIp(req);
		const entry = hits.get(ip);

		if (!entry || entry.resetAt <= now) {
			hits.set(ip, { count: 1, resetAt: now + windowMs });
			return next();
		}

		if (entry.count >= maxRequests) {
			return next(new AppError("Too many requests. Try again later.", 429));
		}

		entry.count++;
		next();
	};
};
