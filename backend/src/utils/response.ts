import type { Response } from "express";

/** Every API answer has one shape: { success, message, data }. */
export const sendSuccess = (res: Response, data: unknown = null, message = "OK", status = 200) => {
	res.status(status).json({ success: true, message, data });
};

/** Errors carry a message only; the details stay in the server log. */
export const sendError = (res: Response, message = "Something went wrong", status = 500) => {
	res.status(status).json({ success: false, message });
};
