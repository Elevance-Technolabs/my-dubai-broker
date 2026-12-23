# Code map

Where things are. [README.md](./README.md) explains how they work, [PENDING.md](./PENDING.md) what is open. Add a row when you add a module, page group or shared helper.

## Backend (`backend/`)

`src/index.ts` starts the server and the background jobs → `src/app.ts` sets up Express → `src/routes.ts` mounts the modules under `/api`.

| Shared | What it does |
|---|---|
| `src/lib/env.ts` | Checks the settings at start. Add new ones here and in `.env.example` |
| `src/lib/auth.ts`, `password.ts`, `signUpError.ts` | Sign-in (better-auth) |
| `src/lib/accessCache.ts` | Remembers sessions and permissions for 30 seconds |
| `src/lib/email.ts`, `notify.ts` | Emails (Resend) and in-app notifications |
| `src/lib/r2.ts` | File storage links |
| `src/lib/logger.ts` | The one logger; `logFailure` for work that may fail quietly |
| `src/middleware/` | Sign-in check, permissions, input validation, rate limit, errors |
| `src/utils/` | `AppError`, answers, paging, query values, time |
| `src/prisma/` | The one database client and its connection pool |
| `src/types/session.ts` | The signed-in user on a request |

Each folder in `src/modules/` has `*.routes.ts` → `*.controller.ts` → `*.service.ts`, with `*.validation.ts` for input rules.

| Module | What it owns |
|---|---|
| `listings` | `service` create and edit, `queries` lists, `publication` submit to delete, `review` decisions, `permits`, `admin` staff table, `insights` figures, `details` category fields, `mapper` + `labels` what the API returns |
| `companies` | Registration, documents, team, company dashboard |
| `invitations`, `profile`, `users` | Team invitations, agent profile, shared user queries |
| `leads`, `deals` | Enquiries with follow-ups; closed-deal claims |
| `admin` | One file per panel page: companies, users, leads, reports, configuration, audit |
| `scoring` | Quality score, visibility ranking, figures |
| `notifications` | List, reminders and expiries (`alerts`), emails |
| `events`, `uploads` | View tracking; upload links, attaching and cleaning files |

`prisma/schema.prisma` is the data model, `prisma/migrations` its history. `tests/integration` runs the real API on an in-memory database, `tests/unit` tests helpers. `scripts/demo-seed.ts` **empties the database** and fills it with demo data.

## Frontend (`frontend/src/`)

| Folder | What is in it |
|---|---|
| `app/[locale]/` | Pages. `(panel)/` holds every signed-in page: `dashboard`, `listings`, `admin`, `notifications` |
| `app/robots.ts`, `sitemap.ts`, `global-not-found.tsx` | Search engines and unknown addresses |
| `components/ui/` | Building blocks: buttons, inputs, selects, breadcrumb |
| `components/layout/` | Navbar, footer, page hero, sections, sidebar, panel frame |
| `components/admin/` | Panel building blocks: cards, filters, tabs, pills, popups, reason dialog, drawers |
| `components/forms/` | Listing forms, one per category, on shared parts |
| `components/onboarding/` | The Sell With Us steps |
| `components/legal/` | One layout for terms, standards and privacy |
| `components/listing-detail/`, `listing-insights/` | A listing in the panel |
| `components/listing-view/`, `property/`, `category/` | Listings on the website |
| `components/views/` | Whole pages that need the browser |
| `services/` | Every API call, one file per backend module |
| `core/` | `api.ts` the request helper, `env.ts` addresses, `company.ts` contact details |
| `lib/` | `seo.ts`, `listingsMetadata.ts` and `structuredData.ts` for search engines, `listingPath.ts` listing addresses, `schemas/` form rules, `utils/` formats, dates, prices, video links |
| `data/` | `categories.ts` the website categories and their collections, filter options, decisions, category texts |
| `i18n/` | English and Arabic texts; page titles in `seo.json` |
| `types/` | `api/` answers of the API, `enums.ts` copies of the database enums |

## Where to change what

| Task | Start at |
|---|---|
| A field on a listing | `schema.prisma` + migration, then the category's form in `components/forms`, its schema in `lib/schemas` and its `toListingPayload` in `services` |
| Who may do something | `backend/src/middleware/permissions.ts` |
| A panel page | `services/`, a view on `components/admin`, a page in `app/[locale]/(panel)`, a link in `components/layout/Sidebar.tsx` |
| An email | `backend/src/lib/email.ts` |
| A category, brand or area page | `frontend/src/data/categories.ts` |
| A filter on the listing pages | `backend/src/modules/listings/listings.search.ts`, `frontend/src/data/listingFilters.ts`, `components/listing-view/FilterFields.tsx` |
| A page title for Google | `frontend/src/i18n/locales/*/seo.json` |
