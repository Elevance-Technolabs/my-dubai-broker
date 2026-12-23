export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

/** The website's own address, used in search-engine tags. Vercel supplies its domain by itself. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  "http://localhost:3000"
).replace(/\/$/, "");

/** Search engines may list the real domain only, not a test address (localhost, *.vercel.app). */
export const SITE_IS_PUBLIC = !/^(localhost|.+\.vercel\.app)$/.test(new URL(SITE_URL).hostname);
