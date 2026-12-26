export type Page = { page: number; limit: number };

export const MAX_PAGE_SIZE = 100;

const positiveInt = (value: unknown, fallback: number) => {
	const n = Math.floor(Number(value));
	return Number.isFinite(n) && n >= 1 ? n : fallback;
};

/** Reads page / limit from a query string; bad values fall back, big ones are capped. */
export const parsePage = (
	query: { page?: unknown; limit?: unknown },
	defaultLimit: number,
	maxLimit = MAX_PAGE_SIZE,
): Page => ({
	page: Math.min(positiveInt(query.page, 1), 1_000_000),
	limit: Math.min(positiveInt(query.limit, defaultLimit), maxLimit),
});

export const skipOf = ({ page, limit }: Page) => (page - 1) * limit;

export const pageInfo = (total: number, { page, limit }: Page) => ({
	total,
	page,
	limit,
	totalPages: Math.ceil(total / limit),
});

/** Most rows of a list that a detail page gets in one go; the page itself splits them into pages. */
export const DETAIL_ROWS = 300;
