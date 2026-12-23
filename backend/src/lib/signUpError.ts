import { AppError } from "../utils/AppError.js";

/** better-auth's reason for refusing a new account (taken email, weak password…), as an error for the client. */
export const signUpError = (error: unknown) => {
	const { body, statusCode } = (error ?? {}) as {
		body?: { message?: string };
		statusCode?: number;
	};
	return new AppError(body?.message ?? "Failed to create user account", body?.message ? (statusCode ?? 400) : 400);
};
