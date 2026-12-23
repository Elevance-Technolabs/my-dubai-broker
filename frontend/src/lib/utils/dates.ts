const DAY_MS = 24 * 60 * 60 * 1000;

/** The value of a date input (YYYY-MM-DD), or empty. */
export const toInputDate = (v?: string | null) => (v ? new Date(v).toISOString().slice(0, 10) : "");

/** The date n days ago (0 is today) as YYYY-MM-DD. */
export const daysAgo = (n: number) => new Date(Date.now() - n * DAY_MS).toISOString().slice(0, 10);

export const today = () => daysAgo(0);
