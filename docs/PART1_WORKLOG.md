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
