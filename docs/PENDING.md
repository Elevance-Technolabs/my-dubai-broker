# Open work

Only what is still open; finished work is in the git history. Last checked 2026-12-22.

## Before the public launch

- Create fresh storage keys and a fresh `BETTER_AUTH_SECRET` for production and set them on Render.
- Set `RATE_LIMIT=on` on Render.
- Verify the email domain in Resend and set `RESEND_API_KEY` and `EMAIL_FROM`.
- Set `NEXT_PUBLIC_SITE_URL` once the site has its own domain.
- Mark the first migration as applied on the live database (README, "Database changes").

## Looks finished to visitors but is not

- The contact form and the newsletter box say thank you but send nothing: there is no API for them.
- The filter window and search box on `/all-listings`, and the search boxes in the hero and FAQ, do not search.
- The social media icons in the footer have no addresses (`SOCIAL_LINKS`).
- `/category/rentals` shows the real estate page.
- Category pages list brands and areas that all open the full category: there is no filter by brand or area.
- Blog, The View, stories and FAQ are fixed texts in the code.

## Smaller gaps

- `pnpm audit --prod` still names `mysql2` and `effect` in the backend. Both come with the Prisma command-line tool and do not run in the API; they go with its next update.
- Some links in the Arabic footer and category lists open the English page.
- The panel is in English only.
- No second sign-in step for platform staff; no list of active sessions.
- Uploads are checked for type and size, not for viruses.
- The rate limit and the session cache live in memory: fine for one server, not for several.
- Bulk decisions in the review queues.
- Long files worth splitting when next changed: backend `listings.permits.ts`, `alerts.ts`, `listings.admin.ts`, `leads.service.ts`; frontend `AdminConfigurationView.tsx`, `ListingInsightsTabs.tsx`, `dashboard/team/page.tsx`.
