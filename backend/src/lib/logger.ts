import pino from "pino";

/** The one server logger. Pass errors as `{ err }` so their stack is kept. */
export const logger = pino({
	level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "test" ? "silent" : "info"),
	redact: ["req.headers.authorization", "req.headers.cookie", "password", "token"],
});

/** For background work whose failure must not fail the request: logs and carries on. */
export const logFailure = (message: string) => (err: unknown) => {
	logger.error({ err }, message);
};
