export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** Minutes between an enquiry and the first answer; null while unanswered. */
export const responseMinutes = (lead: { createdAt: Date; firstRespondedAt: Date | null }) =>
	lead.firstRespondedAt ? (lead.firstRespondedAt.getTime() - lead.createdAt.getTime()) / MINUTE_MS : null;

/** A database filter for a period; undefined when neither end is set. */
export const dateRange = (from?: Date, to?: Date) => (from || to ? { gte: from, lte: to } : undefined);
