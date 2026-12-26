# My Dubai Broker (MDB)

A marketplace for luxury assets (real estate, cars, yachts, private aviation, collectibles) and the panel behind it. A company registers in one category, the platform team verifies it, and its listings go live once a reviewer approves them.

```
backend/    Express + TypeScript + Prisma + PostgreSQL API
frontend/   Next.js (App Router) + TypeScript website and panel
docs/       README (how it works), CODEMAP (where things are), PENDING (what is open)
```

One git repository, two packages; each has its own `package.json` and lockfile.

## Quick start

```bash
cd backend
cp .env.example .env               # fill in the values, each is explained in the file
pnpm install
pnpm prisma generate
pnpm prisma migrate deploy         # creates the tables of an empty database
pnpm dev                           # http://localhost:3001

cd ../frontend
cp .env.example .env.local
pnpm install
pnpm dev                           # http://localhost:3000
```

With a shared database, set `ALERT_JOB=off` locally so only the server sends reminders.

## Before you commit

Run in the package you changed: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

- After changing dependencies, and once a month: `pnpm audit --prod`. Old versions of Next.js and better-auth had critical security holes.
- One place for each thing: look in [CODEMAP.md](./CODEMAP.md) before adding a component, helper or query.
- Backend layers: routes (who may call, input rules) → controller (request and response) → service (business rules, database). Services throw `AppError`; `error.middleware.ts` turns every error into `{ success: false, message }`.
- Inside a transaction use only its `tx`, never the global `prisma`: a second connection can lock up a busy server. The tests fail if you do.
- Lists are paged with `utils/pagination.ts` (at most 100 rows a page).
- The frontend calls the API only through `src/services`, which use `core/api.ts` (it adds the sign-in token).
- A new public page gets its title and description in `i18n/locales/{en,ar}/seo.json` and `pageMetadata("/path")`; it is then in the sitemap too.
- Never write a listing or category address by hand: use `listing.path` and the helpers in `data/categories.ts`. When a page moves, add a permanent redirect in `next.config.ts`.
- No `loading.tsx` above a public page: it makes Next.js answer 200 for pages that do not exist.

## Database changes

Edit `prisma/schema.prisma`, then `pnpm prisma migrate dev --name what_changed` on a development database and commit the new folder in `prisma/migrations`. The live database is updated with `pnpm prisma migrate deploy`.

The live database was made with `db push`, before migrations existed; `0_init` was marked as applied on it on 2026-12-26. Run `migrate deploy` before pushing code that needs the change.

## API

Every address starts with `/api`. Answers are `{ success, message, data }`; errors `{ success: false, message }`, plus `errors: [{ field, message }]` when fields are wrong. Sign-in returns a `set-auth-token` header, sent back as `Authorization: Bearer <token>`.

| Address | Who | What |
|---|---|---|
| `/auth/*` | everyone | Sign in and out, email code, password reset (better-auth) |
| `/companies` | public / company | Registration, own company, dashboard, team |
| `/invitations` | company, public link | Invite a team member, accept an invitation |
| `/listings/public` | everyone | Listings on the website |
| `/listings` | company, staff | Create, edit, submit, unpublish, sold out, delete, permits, review |
| `/leads` | public (send), company | Enquiries, stages, follow-ups |
| `/deals` | company, staff | Closed-deal claims and their review |
| `/uploads` | public / signed in | Upload links for photos and documents |
| `/notifications`, `/profile`, `/events` | signed in / public (events) | Notifications, agent profile, view tracking |
| `/admin` | platform staff | Companies, users, leads, reports, configuration, audit log |

A listing's agent number is public only when the company ticked "show" and the platform has not hidden it (`PATCH /listings/:id/agent-phone`). The agent's name and email are never public.

The exact routes, permissions and input rules are in each module's `*.routes.ts` and `*.validation.ts`.

---

## Architecture

### The core data model

Everything revolves around one `Listing` table plus a category-specific "details" sub-table, not five separate listing tables. This is deliberate — see `prisma/schema.prisma` in the backend for the source of truth, but the shape is:

```
Listing (category, assetType, offeringType, pricing, location, media, status...)
  ├─ RealEstateListing    (1:1, when category = REAL_ESTATE)
  ├─ CarListing           (1:1, when category = CARS)
  ├─ YachtListing         (1:1, when category = YACHTS)
  ├─ PrivateAviationListing (1:1, when category = PRIVATE_AVIATION — covers both jets AND helicopters)
  └─ CollectibleListing   (1:1, when category = COLLECTIBLES)
```

Three-layer classification, **all stored on the base `Listing` row**:
- `category` — one of `REAL_ESTATE | CARS | YACHTS | PRIVATE_AVIATION | COLLECTIBLES`
- `assetType` — narrower type within a category, e.g. `VILLA`, `SEDAN`, `MOTOR_YACHT`, `JET`, `HELICOPTER`, `WATCH`. **Jets and helicopters are asset types under `PRIVATE_AVIATION`, not separate categories**.
- `offeringType` — the commercial purpose: `SALE | LONG_TERM_RENT | SHORT_TERM_RENT | OFF_PLAN | CHARTER | PRICE_ON_REQUEST`

Status is **dual-track and deliberately kept separate** — don't collapse these into one status field:
- `approvalStatus`: `DRAFT → SUBMITTED → PENDING_REVIEW → CHANGES_REQUIRED / APPROVED / REJECTED` — controlled by platform reviewers
- `publicationStatus`: `UNPUBLISHED → SCHEDULED → LIVE → PAUSED → EXPIRED → ARCHIVED` — controlled by the company/system (a listing is auto-published to `LIVE` when approved, but can independently be `PAUSED` without losing approval)

Pricing is flexible per offering type — `salePrice`, `annualRent`, `monthlyRent`, `dailyRate`, `charterRate` are all optional fields on one row; which ones are populated depends on `offeringType`. Currency is per-listing (`Currency` enum), never hardcoded.

### Listings

All categories use one API, `/listings` (`backend/src/modules/listings/`): `{ category, assetType, offeringType, ...core fields, details: { ...category fields } }`. The base row and its category row are saved in one transaction. An edit to a live listing waits as `pendingChanges` until a reviewer approves it.

**Offering types & pricing**: a listing has one active price field matching its `offeringType` (`salePrice`, `annualRent`, `monthlyRent`, `dailyRate`, `charterRate`); `updateListing` clears the others whenever a price is supplied. Only **jets and helicopters** expose a charter option in the UI (SALE or CHARTER, priced per hour → `charterRate` or per day → `dailyRate`). Frontend display goes through `resolveListingPrice` (`lib/utils/listingPrice.ts`) / `Listing.priceSuffix` (`adaptListing.ts`) for the "/ hr", "/ day" suffixes.

**Public pages show real data only**: the category, collection and listing pages, `/search` and the home carousel read approved+live listings from `GET /listings/public` (search words and filters: `listings.search.ts`). Don't reintroduce hardcoded sample listings — `src/data/category-data.ts` is for editorial content only.

### Website addresses and search engines

| Address | Page |
|---|---|
| `/cars` | A category (`data/categories.ts`) |
| `/cars/listings?page=2` | Everything in it, 13 a page |
| `/cars/ferrari`, `/real-estate/palm-jumeirah` | A collection: a brand, area or type, listed in `data/categories.ts` |
| `/cars/ferrari/ferrari-sf90-mdb-cr-00007` | A listing |

- The reference at the end of a listing's address finds it, so a changed title redirects to the new address. A listing that is no longer live answers 404.
- A list page without listings is `noindex` and not in the sitemap. It appears by itself when the first listing is live.
- Old addresses (`/category`, `/all-listings`, `/details`, `/blog`, `/article`, `/onboarding`) redirect permanently.
- Filters and searches live in the address (`/cars/listings?brand=Ferrari&minPrice=1000000`), read and written by `lib/listingFilters.ts`. Such an address is `noindex` and points to the plain page.
- Each category's filters are in `data/listingFilters.ts`. Prices are compared in AED; the exchange rates are in the backend's `listings.search.ts` (the euro and pound ones are approximate). A price on request never matches a price filter.
- The whole site is `noindex` on localhost and on `*.vercel.app` (`SITE_IS_PUBLIC` in `core/env.ts`). Setting `NEXT_PUBLIC_SITE_URL` to the real domain turns indexing on.
- Phone, address, licence and social links: `core/company.ts`. Empty ones are not shown.
- Arabic is off: only the languages in `liveLocales` (`i18n/config.ts`) can be opened; `/ar` redirects to English. Adding `"ar"` there turns it on.

### Roles & permissions

Five roles (`prisma/schema.prisma` `UserRole` enum): `super_admin, platform_reviewer, company_owner, company_manager, agent`. Companies invite only `company_manager` and `agent` (the Listing Coordinator and Viewer roles were removed 2026-12-08).

Backend enforcement lives in `src/middleware/permissions.ts` — a `Capability` string union (e.g. `"listings.create_draft"`, `"admin.approve_companies"`) mapped per role in `ROLE_CAPABILITIES`. `requireCapability(capability)` middleware checks this via `userHasCapability(userId, role, capability)`, which layers a **per-user override** on top of the role default: it reads `User.permissions Json?` (e.g. `{ "listings.submit_to_platform": true }`) and, if that capability has an explicit `true`/`false` there, that wins outright; otherwise it falls back to the role default. This always re-reads from the DB (not session data), so a permission change or a deactivation takes effect on the very next request. This is the pattern to follow for any new route that needs role gating — don't invent a new authorization mechanism, and don't bypass `userHasCapability` by checking `role` directly if per-user overrides should apply.

The frontend's `src/types/enums.ts` `UserRole` matches the five roles, along with grouping arrays `COMPANY_ROLES`/`COMPANY_MANAGEMENT_ROLES`/`PLATFORM_STAFF_ROLES` used by `Sidebar.tsx` and the route-level layout guards (`dashboard/layout.tsx` etc.) instead of hardcoded role strings.

**Team creation**: owners/managers invite teammates by email + role — this is the *only* way agents and managers join a company now. Backend: `src/modules/invitations/` (`POST /invitations` to send, `GET /invitations/token/:token` + `POST /invitations/token/:token/accept` for the invited person, no account required until they accept, no email/OTP verification required either — see Auth below). Frontend: `/dashboard/team` (send/list/revoke, owner+manager only) and the public `/invite/[token]` acceptance page. The invite form can set `permissions: { "listings.submit_to_platform": true }` on send (a checkbox, shown only when inviting an `AGENT`) — the one per-user override the plan specifically calls for.

**Deactivation**: `companies.service.ts` `deactivateUser`/`reactivateUser` (routes under `/companies/me/users/:userId/...`, `team.deactivate_users` capability — owner-only per the existing matrix, not manager) call better-auth's `auth.api.banUser`/`unbanUser`, which revokes access immediately. Deactivating reassigns that user's still-open leads (`stage NOT IN (WON, LOST)`) to the company owner; **listings are deliberately left alone** — the plan is explicit that the company owns business records and the user account only controls access, so a deactivated agent's listings keep their original `creatorId`. Frontend: the "Active Members" section on `/dashboard/team` (owner-only).

**Agent profile vs. login account**: the plan calls these out as separate records, and the schema already modeled it (`AgentProfile`, 1:1 with `User`). `src/modules/profile/` (`GET/PATCH /profile/me`) does get/upsert on the caller's own profile: display name, bio, photo, phone/WhatsApp/email each with a public-visibility toggle, languages. Frontend: `/dashboard/profile`. Not done: per-category credentials (`specialities`/`credentials Json?` fields exist on the model, no UI collects them yet), and public-facing pages still read the raw `User` record instead of `AgentProfile`.

### Auth

[better-auth](https://better-auth.com) (`backend/src/lib/auth.ts`), with a Prisma adapter; it is the only auth code in the backend. `requireAuth` middleware (`src/middleware/auth.middleware.ts`) populates `req.user`/`req.session` from the better-auth session; that's the entire file now. Don't recreate a wrapper around better-auth's routes; call `authClient` (frontend) or `auth.api` (backend) directly, matching every real path in the codebase.

**Cross-site sessions (bearer token)**: in production the frontend and backend are on different sites, so the session cookie can't be relied on. better-auth's `bearer()` plugin is enabled; the frontend stores the `set-auth-token` header from sign-in in localStorage (`src/lib/auth-token.ts`) and sends `Authorization: Bearer` on every request — better-auth calls via `fetchOptions` in `auth-client.ts`, everything else via `core/api.ts`. Always sign out through the exported `signOut` (it clears the token). Any new code that calls the backend must go through `apiRequest` or it won't be authenticated in production.

**Two ways to create an account**: company onboarding (`/companies/onboarding`, creates the owner) or accepting an invitation (`/invitations/token/:token/accept`). Both call `auth.api.signUpEmail` server-side and then explicitly set `role`/`companyId` — there's no client-side self-registration for any role.

**Password reset** works end-to-end: better-auth's native `sendResetPassword` (configured in `auth.ts`) sends the reset link by email (see "Email" below), with `requestPasswordReset`/`resetPassword` client actions and `/forgot-password`/`/reset-password` pages on the frontend.

**Email confirmation (6-digit code)**: `requireEmailVerification` is on. After the Sell With Us form the owner gets a 6-digit code (better-auth `emailOTP` plugin, 10 minutes, 5 attempts) and confirms it on the wizard's "Confirm your email" screen (`components/auth/EmailCodeVerification.tsx`, Resend code after 60 s). Signing in to an unconfirmed account sends a new code and shows the same screen on the login page. Invited users are confirmed by accepting their invitation link and get no code. The plugin's other routes (OTP sign-in, OTP password reset, email change) are blocked in `disabledPaths`, as is the direct `/sign-up/email` (accounts are created only by onboarding and invitations). Without `RESEND_API_KEY` the code is printed in the backend log.

**If you're seeding a fresh database**, note the super-admin/platform-reviewer accounts are hashed with `hashPassword` from `src/lib/password.ts` (`prisma/seed.ts`) — the same custom scrypt (`r=8`) hasher `auth.ts` verifies with. Any hash made another way (better-auth's default `r=16`, bcrypt) will silently fail to log in. If a seeded login fails, check this first.

### Email

`src/lib/email.ts` — `sendEmail()` calls the Resend REST API with `fetch` (no SDK): an idempotency key, up to 3 attempts with back-off on 429/5xx, a 15 s timeout; it reports `delivered` / `permanent` failure. `emailTemplates` holds the branded layout (black header, gold wordmark, plain-text alternative) and the four emails: `verificationCode`, `resetPassword`, `invitation`, `notification`. Codes, password resets and invitations are sent directly. Every in-app notification is emailed **once**, when it is first raised: new rows have `emailPending = true`, and `modules/notifications/notificationEmails.ts` (every 30 s, started in `index.ts`) claims each row, sends it and sets `deliveredEmail`/`sentAt`; a repeat of the same alert only raises its count and is not emailed again; rows older than a day are dropped. Testing: `EMAIL_FROM="My Dubai Broker <onboarding@resend.dev>"` delivers only to the Resend account owner. Going live: verify the domain in Resend (DNS), then change only `RESEND_API_KEY` and `EMAIL_FROM`.

### Uploads & media

Cloudflare R2 (S3-compatible), via presigned URLs — the client asks the backend for a presigned PUT URL (`POST /uploads/presign`), uploads the file directly to R2, then references the returned `uploadId` when creating/updating a listing (`photoUploadIds: string[]`). Backend helpers: `src/modules/uploads/uploads.service.ts` — `withAttachedUploads` (create flow) and `withMergedListingPhotos` (update flow, merges kept existing photos with newly uploaded ones). Frontend: `src/services/upload.service.ts` — `UploadService.sendWithPhotos(endpoint, method, data)` is the standard way any listing form submits (uploads photos first, then sends the JSON body with `photoUploadIds` attached).

### Company onboarding

Multi-step conceptually (`CompanyOnboardingStep` enum: `SELECT_CATEGORIES → UPLOAD_DOCUMENTS → COMPANY_PROFILE → SUBMITTED → COMPLETED`), but the backend implementation (`companies.service.ts` `updateOnboarding`) is still one monolithic call at the very end — account, company, and documents are all created atomically together, not saved incrementally per step. It sets `CompanyStatus.SUBMITTED` on completion and records the transition in `StatusHistory`.

**Where uploaded files are stored**: images (`companyLogo`, `coverImage`, `listingLogo`) are columns on `Company` (`<field>Url`). The 10 verification documents (trade/RERA licence, Emirates ID, passport, dealer licences, AOC, …) are **`CompanyDocument` rows**, `documentType` = snake_case field name (`emirates_id`, `aoc_operator_document`, …) — there are no `emiratesIdUrl`-style columns on `Company` (writing one throws `Unknown argument`). On read, `companies.mapper.ts` `mapCompanyMedia` flattens the latest document per type back into `<camelType>Url` and presigns it, so API consumers (e.g. `AdminCompaniesView.tsx`) still read `company.tradeLicenseUrl` etc. Any endpoint returning a company must include `documents` and go through `mapCompanyMedia`.

**Account creation isn't in the company transaction**: `auth.api.signUpEmail` commits the user on its own, then `createOnboardedCompany` runs the company/document/status-history transaction. If that throws, `updateOnboarding` deletes the new user so no company-less account is left behind. Keep that compensating delete if you restructure this flow.

Progress persistence and a completion indicator are handled **client-side** instead (`components/onboarding`, `lib/onboardingDraft.ts`): the JSON-safe, non-sensitive form fields (not file selections, not the password) autosave to `localStorage` on every change, restore on return with a "Welcome back" banner, and a live completion percentage renders as a progress bar.


### Review, leads and reminders

Reviewers approve, reject or ask for changes on companies, listings, permits and deals; a reason is required to reject or to ask for changes. Each decision writes a status history row, an audit record and a notification. A platform reviewer only acts on what a super admin assigned to them.

Enquiries (`POST /leads`) go to the listing's creator; repeats are flagged, not blocked. The first answer sets `firstRespondedAt`, which the response figures use. Reminders and expiries (late answers, permits, documents) run in `modules/notifications/alerts.ts`.

## Good to know

- **Zod 4**: `z.record()` takes two arguments.
- **`req.params.id`** is read as `req.params.id as string` (`noUncheckedIndexedAccess`).
- `tsx` runs code without checking types; `pnpm typecheck` does.
- **Enum values never reach the screen raw**: use the label maps in `listings.labels.ts`.
- **Category fields** are cleaned against the schema in `listings.details.ts` (`cleanCategoryDetails`); a new field needs the schema, the form and nothing in between.

## Deploy

Pushing to `main` deploys both.

- **Backend (Render)**: build `pnpm install --frozen-lockfile && pnpm run build`, start `pnpm start:prod`. Needs every variable of `backend/.env.example`.
- **Frontend (Vercel)**: needs `NEXT_PUBLIC_API_URL=https://<backend>/api` and `NEXT_PUBLIC_BETTER_AUTH_URL=https://<backend>` (no `/api`); they are fixed at build time, so redeploy after a change. `NEXT_PUBLIC_SITE_URL` is the site's own address once it has its own domain.
- **R2 bucket CORS** (Cloudflare dashboard) must list every frontend address with `PUT`, `GET`, `HEAD` and the header `content-type`. A missing one shows as a CORS error right after `/uploads/presign`.
- After changing a dependency, commit the package's `pnpm-lock.yaml`.
