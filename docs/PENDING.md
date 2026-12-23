# Open work

Only what is still open; finished work is in the git history. Last checked 2026-12-22.

## Before the public launch

- Create fresh storage keys and a fresh `BETTER_AUTH_SECRET` for production and set them on Render.
- Set `RATE_LIMIT=on` on Render.
- Verify the email domain in Resend and set `RESEND_API_KEY` and `EMAIL_FROM`.
- Set `NEXT_PUBLIC_SITE_URL` on Vercel once the site has its own domain, and redeploy: until then Google is told to skip the whole site. Then add the site to Search Console and send it the sitemap.
- Fill in `frontend/src/core/company.ts`: phone, address, licence, social pages.
- Replace the made-up parts: the author, quote and figures in the 2026 market report, the testimonials on `/stories` and the placeholder brand logos.
- Mark the first migration as applied on the live database (README, "Database changes").

## Looks finished to visitors but is not

- The contact form and the newsletter box say thank you but send nothing: there is no API for them.
- The filter window and search box on the list pages, and the search boxes in the hero and FAQ, do not search.
- The social media icons in the footer have no addresses yet.
- The View, stories and FAQ are fixed texts in the code. Five of the six articles are marked "Coming soon".
- `/developers/[id]` shows demo data (`noindex`).

## Smaller gaps

- `pnpm audit --prod` still names `mysql2` and `effect` in the backend. Both come with the Prisma command-line tool and do not run in the API; they go with its next update.
- Arabic is switched off until the next version.
- The panel is in English only.
- No second sign-in step for platform staff; no list of active sessions.
- Uploads are checked for type and size, not for viruses.
- The rate limit and the session cache live in memory: fine for one server, not for several.
- Bulk decisions in the review queues.
- Long files worth splitting when next changed: backend `listings.permits.ts`, `alerts.ts`, `listings.admin.ts`, `leads.service.ts`; frontend `AdminConfigurationView.tsx`, `ListingInsightsTabs.tsx`, `dashboard/team/page.tsx`.
