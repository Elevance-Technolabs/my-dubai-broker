import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../lib/logger.js";
import { AppError } from "../utils/AppError.js";
import { sendError } from "../utils/response.js";

/** better-auth and body-parser errors carry their HTTP status (and better-auth its own message). */
type HttpError = {
	statusCode?: unknown;
	message?: unknown;
	body?: { message?: unknown };
};

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);

/** The status and message a client may see for an error. */
export const describeError = (err: unknown): { status: number; message: string } => {
	if (err instanceof AppError) return { status: err.statusCode, message: err.message };
	if (err instanceof ZodError) {
		return {
			status: 400,
			message: `Validation Error: ${err.issues.map((issue) => issue.message).join(", ")}`,
		};
	}

	const { statusCode, message, body } = (err ?? {}) as HttpError;
	const status = typeof statusCode === "number" ? statusCode : undefined;
	const authMessage = text(body?.message);
	if (authMessage) return { status: status ?? 400, message: authMessage };

	// Anything else is unexpected: the details (e.g. a database error with the
	// full query) stay in the server log, the client gets a plain message.
	if (status === undefined || status >= 500) {
		return {
			status: status ?? 500,
			message: "Something went wrong. Please try again.",
		};
	}
	return { status, message: text(message) ?? "Something went wrong" };
};

// Express recognises an error handler by its four parameters.
export const globalErrorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
	const { status, message } = describeError(err);
	const context = { method: req.method, path: req.path, status };
	if (status >= 500) logger.error({ ...context, err }, "Request failed");
	else logger.info({ ...context, reason: message }, "Request refused");
	sendError(res, message, status);
};
