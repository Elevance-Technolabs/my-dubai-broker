# Part 1 (PDF pages 1–13) — Super Admin work log

Source: `C:\Users\Jaymin\Downloads\My_Dubai_Broker_Developer_Changes.pdf` (owner review, 25 Nov 2026).
Read this file first after a context reset. Update the status lines as work lands.

## Owner decisions (2026-11-26)
- Keep the current UI (white / navy / gold, `components/admin/AdminUI.tsx` building blocks). No redesign.
- **No subscriptions anywhere** (PDF p3 "subscription/account status", p11 "subscription expiry", "7 days before expiry").
- **No filters on the Super Admin Overview page** (cards just link to filtered lists).
- **Email**: no provider yet. Every alert/summary is an in-app notification now, stored with
  `emailPending` so email delivery can be added later without rework (`lib/email.ts` is the placeholder).
- **Alerts go to**: Super Admin = all; reviewer = only assigned items; company owner + assigned agent = their own leads.
- **Lead response rule**: a status change alone is NOT a response. Response = a logged contact
  (Call / WhatsApp / Email / Meeting, optional note). UI: "Log contact" button on each lead, and the same
  pop-up when the status is changed to Contacted. Old leads keep their existing firstRespondedAt.
- **Verified deals**: build the agent "Report Closed Deal" form now (Part 2 Change 11) so the admin review works.
- No screen recordings / screenshots needed.

## Key facts about the code (verified)
- Local `backend/.env` DB **is the live DB**. Additive schema changes only; never blanket deletes.
- Live: frontend https://my-dubai-broker.vercel.app (Vercel), backend https://mdb-backend-yg9b.onrender.com (Render), both auto-deploy from `main`.
- Do not run `pnpm build` while `pnpm dev` runs (corrupts `.next`, "Jest worker" error).
- Admin pages: `frontend/src/app/[locale]/(panel)/admin/*` → views in `frontend/src/components/views/Admin*View.tsx`; service `frontend/src/services/admin.service.ts`.
- Admin API: `backend/src/modules/admin/*` (stats, companies, listing-approvals, users, leads, reports, config, audit-log).
- List views read their filters from the URL (`filtersFromUrl`), plus `?company=` / `?listing=` / `?lead=` / `?deal=` to open a record.
- Leads: `backend/src/modules/leads/*`. Models Lead / LeadActivity / FollowUp exist. Partner page: `(panel)/dashboard/leads/page.tsx`.
- Notifications: producers now use HIGH/MEDIUM/LOW; new code uses `lib/notify.ts`.
- Audit: `auditLog` rows have previousValue/newValue JSON; UI shows only action code.
- Background jobs pattern: `setInterval` jobs started in `index.ts` (upload cleanup, scoring).

## Plan / status
1. [x] 01 Overview cards → filtered lists (URL filters on companies, listings, listing-approvals, leads; back to Overview).
2. [x] 04 Leads: contact logging (response rule), lead detail (timeline, notes, follow-ups, assignment), admin filters + SLA, agent-only access fix.
3. [x] 04 Verified deals: DealClaim model, agent submit with private evidence, admin review (approve / reject / more info), duplicates blocked, audit + notifications.
4. [x] 02 Company 360 page `/admin/companies/[id]` (overview, documents, team, listings, enquiries, deals, activity).
5. [x] 05 User profile `/admin/users/[id]`.
6. [x] 03 Listing review: live listing link, trust flags (duplicates, availability, expiry, photos, rejected claims), flagged filter.
7. [x] 08 Audit log: `admin.audit.ts` (filters, record labels, major/minor, CSV export with formula-injection guard), listing edits recorded with before/after, lead (re)assignment, requester on approved edits. Screen with filters + details drawer.
8. [x] 09 Notifications: CRITICAL/HIGH/MEDIUM/LOW (old values mapped), tabs All/Unread/Action/Overdue/Information, resolved ≠ read, `modules/notifications/alerts.ts` job every 5 min (unassigned, first response, follow-ups, review delays, availability; grouped, repeat ≤ hourly/daily, auto-resolve) + daily summary 08:00 GST. Thresholds in `PlatformSetting alert_thresholds`, edited on Configuration (reason + audit). `ALERT_JOB=off` disables the job (use when running locally against the live DB).
9. [x] 06 Reports: exceptions, funnel, company/agent comparison, verified deals, drill-down links. 07 Config history shows old → new values.
10. [x] Tests: `t_leads_deals.mjs` 37/37, `t_part1b.mjs` 39/39, alert job 8/8; `pnpm build` OK; backend tsc clean; all test rows removed. **Not committed — commit only when the owner says.**

## Done so far (2026-11-26)
- 01: overview cards link to filtered lists; `filtersFromUrl` / `overviewBack` in AdminUI; companies `status=AWAITING`; leads `response=`.
- 04: leads.service rewritten (loadLeadFor access rule: staff read-only, agents own leads only; contact log = response; Lost needs reason; follow-ups API).
  Partner page has Log contact / Contacted pop-up / Lost reason / Report closed deal. Admin Leads has filters + `LeadDetailDrawer`.
- 04 deals: `backend/src/modules/deals/*` (`/api/deals`), `lib/notify.ts` (grouping, escalation, emailPending, resolve, repeatAfterMinutes), admin page `/admin/deals`.
- Test helpers live in the scratchpad (`scripts/zz-*.ts`, copy into `backend/scripts/` to run; never commit them). Cleanup deletes only recorded ids.
- Bash heredocs with backticks break: write python specs to scratchpad and run `edit.py <spec>`.
- After deploy the alert job starts on Render automatically (first run 1 min after boot).

## Part 2 – Company Owner changes (PDF pages 14–26), 2026-12-08 — local only, not published
Owner kept: 01/03 contrast + 02, 03, 04, 05, 07, 08 (title only), 12, 13 (title only). Removed: 06, 09, 10, 11. No real email yet.
- Readability: `.panel-ui` in `globals.css` redefines the grey/slate shades one step darker; set on the panel and on `<body>` (pop-ups) by `AdminPanelLayout`. Public site untouched.
- 02/03: company Overview order = KPIs → Action required → Company listings → analytics. Agent filter (`agentId`) in `companies.dashboard.ts`: listings by creator, leads by assignee; validated against the company team. Shared `SearchableSelect` / `FilterSearchSelect` in `AdminUI.tsx`.
- 05: `listings/developers.ts` (PlatformSetting `property_developers`, defaults), `GET /listings/developers`, `PUT /admin/config/developers` (reason + audit). Form field `DeveloperField` (Real Estate only, "Other" stays on that listing).
- 08: label "Why This Listing Deserves to Be Seen" in all categories (the field is still not saved — owner's choice).
- 12: Team member profile pop-up `components/dashboard/TeamMemberDrawer.tsx` ← `GET /companies/me/users/:id/profile` (owner + managers; reuses `getUserProfile(id, { companyId })`). Managers can now read the team list; deactivate/permissions stay owner-only.
- 13: owners see "Company Profile" (sidebar + page title).
- Tests: owner-changes API test 26/26, browser checks, `pnpm build` OK. Test rows removed.

## One category per company account, 2026-12-08 — local only, not published
Owner's rule: a seller signs up for exactly one category (Private Aviation = jets + helicopters). Another category needs a separate account with a different email. The category cannot be changed later, also not when the platform asks for changes.
- Data: `Company.categories CompanyCategory[]` → `Company.category CompanyCategory` (schema.prisma, seed.ts, demo-seed.ts). All 6 companies had exactly one category.
- Backend: onboarding takes `category`; only that category's licences + owner ID documents are accepted and all are required (`assertDocumentsFitCategory` in companies.service, checked before the account is created). Resubmission cannot change the category and needs the category's documents uploaded or on file. Listings can only be created in the company's category. Admin filters / CSV / profile read `category`.
- Frontend: wizard step 1 is a single choice (radio cards); only the chosen category's documents are shown, validated and uploaded; old local drafts with one category are kept. Registration (resubmit) page shows the category read-only. ListingManager, admin company list / 360 / user profile read `category`.
- **DB already changed (2026-12-08, with the permit work below):** `companies.categories` dropped, `category` NOT NULL.
- Create / edit listing: the form opens on the company's own category with Asset Category locked (`LISTING_FORMS` / `FORMS_BY_CATEGORY` in ListingManager). Private Aviation opens on Jet and can switch to Helicopter. The edit page shows the listing's category locked. The blank "Select an option" form (`DefaultListingForm`, `defaultListingSchema`) is removed. Collectibles still has no listing form.

## Real Estate permits, Resend email, 6-digit sign-up code, roles — 2026-12-08 — local code, DB already changed
**The live DB was changed now (owner chose this). The deployed backend/frontend are the old code until this is pushed, so push soon.** DB changes: `UserRole` without listing_coordinator/viewer (default `agent`), `PermitStatus` enum + `listing_permits` table, `real_estate_listings.permitNumber` dropped, `notifications.emailPending` default true (existing rows set false), `companies.categories` dropped, all existing users `emailVerified = true`. The one live Real Estate listing without a permit (demo villa, Palm Jumeirah) was set EXPIRED with a "Permit needed" notification to its owner.
- Roles: only super_admin, platform_reviewer, company_owner, company_manager, agent. Companies invite Company Manager and Agent.
- Permit (Real Estate only; no licence number): `ListingPermit` (number, private PDF in `permits/`, `expiresOn` Dubai date, PENDING/ACTIVE/REJECTED/SUPERSEDED). `listings/listings.permits.ts`. Created with the listing (required), becomes ACTIVE when the listing is approved; the listing's `expiresAt` = end of the permit day (Dubai). Renewal: `POST /listings/:id/permit` (company) → `/permit/approve` or `/permit/reject` (assigned reviewer or super admin; reason required). The old permit stays in force until its date; approval swaps it in and puts an expired listing live again; rejection keeps the old one and tells owners + creator why. Permit is never public.
- Alerts (`checkPermits`, part of the 5-minute alert job): reminders 7/5/3/2/1 days before the end to super admins, assigned reviewer, company owners and the listing creator, once each; none while a renewal waits (staff get one "renewal to review" notice). On expiry a live listing becomes EXPIRED (status history actor `system`) and everyone is told once.
- UI: Real Estate form "Permit" section (number, end date, PDF); permit panel on the company listing page, in the edit form and in the admin listing drawer (approve / reject); "Permit renewal" pill in admin listings; the admin queue includes waiting renewals; admin search finds permit numbers.
- Email: Resend via `fetch` (`lib/email.ts`); each notification emailed once (`notificationEmails.ts`, every 30 s). Codes, resets and invitations sent directly. The old direct status/lead emails were removed (they duplicated the notification email). Env: `RESEND_API_KEY`, `EMAIL_FROM` (`EMAIL_VERIFICATION` removed).
- Sign-up code: 6 digits, 10 minutes, Resend after 60 s; after the Sell With Us form and on sign-in to an unconfirmed account. Invited users are confirmed by their link. `/sign-up/email` and unused OTP routes are closed.
- Legacy `/real-estate` API module deleted (unused by the frontend; it let a listing skip the permit).
- Tests: API end-to-end 52/52 (sign-up code, roles, permit create/approve/renew/reject/remind/expire/restore, guards); browser checks (form, panel, modal, admin drawer); backend tsc and frontend `pnpm build` OK. Test rows removed.
