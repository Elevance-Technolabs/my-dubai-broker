"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { SectionCard, StatTile } from "@/components/admin/Cards";
import { DateField, FilterBar, FilterSelect } from "@/components/admin/Filters";
import { PageHeader } from "@/components/admin/PageHeader";
import { Spinner } from "@/components/admin/Spinner";
import { CATEGORY_OPTIONS } from "@/data/filterOptions";
import { daysAgo } from "@/lib/utils/dates";
import { downloadCsv } from "@/lib/utils/downloadCsv";
import { fmtGst, fmtMinutes, fmtMoney, fmtNumber, fmtPercent, humanize } from "@/lib/utils/format";
import { AdminService } from "@/services/admin.service";
import { DEAL_TYPE_LABELS } from "@/services/deal.service";
import type { ReportSummary } from "@/types/api/admin";

const defaultFilters = () => ({ from: daysAgo(30), to: daysAgo(0), category: "", companyId: "" });

/** Listing, company, lead and performance reports with export (Super Admin). */
export default function AdminReportsView() {
  const [filters, setFilters] = useState(defaultFilters);
  const [data, setData] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [companies, setCompanies] = useState<{ value: string; label: string }[]>([]);

  const load = useCallback(async () => {
    if (filters.from && filters.to && filters.from > filters.to) {
      toast.error("The start date must be before the end date.");
      return;
    }
    setLoading(true);
    const res = await AdminService.getReportSummary(filters);
    if (res.success && res.data) setData(res.data);
    else toast.error(res.error || "Failed to load reports");
    setLoading(false);
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    AdminService.getCompanies({ limit: 100, sort: "name" }).then(
      (r) => r.success && setCompanies((r.data?.companies ?? []).map((c) => ({ value: c.id, label: c.name }))),
    );
  }, []);

  const exportType = (type: string) =>
    downloadCsv(`/admin/reports/export/${type}`, filters, `${type}-report-${filters.from}-to-${filters.to}.csv`);

  const max = Math.max(1, ...(data?.daily ?? []).map((d) => Math.max(d.views, d.enquiries)));
  // Every figure opens the records behind it, with the same period and filters.
  const q = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
    return p.toString() ? `?${p}` : "";
  };
  const scope = { companyId: filters.companyId, category: filters.category };
  const leadsHref = (extra: Record<string, string> = {}) =>
    `/admin/leads${q({ ...scope, dateFrom: filters.from, dateTo: filters.to, ...extra })}`;
  const listingsHref = (extra: Record<string, string>) => `/admin/listings${q({ ...scope, ...extra })}`;

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title="Reports"
        subtitle="Listing, company, lead and performance reporting for the selected period."
        actions={
          <div className="flex flex-wrap gap-2">
            {["listings", "companies", "leads", "performance"].map((t) => (
              <ActionButton key={t} className="h-10" onClick={() => exportType(t)}>
                Export {t}
              </ActionButton>
            ))}
          </div>
        }
      />

      <FilterBar onReset={() => setFilters(defaultFilters())}>
        <DateField label="From" value={filters.from} onChange={(v) => setFilters((f) => ({ ...f, from: v }))} />
        <DateField label="To" value={filters.to} onChange={(v) => setFilters((f) => ({ ...f, to: v }))} />
        <FilterSelect
          label="Category"
          value={filters.category}
          onChange={(v) => setFilters((f) => ({ ...f, category: v }))}
          options={CATEGORY_OPTIONS}
        />
        <FilterSelect
          label="Company"
          value={filters.companyId}
          onChange={(v) => setFilters((f) => ({ ...f, companyId: v }))}
          options={companies}
        />
        <div className="flex flex-wrap gap-1 sm:ml-auto">
          {[7, 30, 90].map((n) => (
            <ActionButton
              key={n}
              className="h-10"
              onClick={() => setFilters((f) => ({ ...f, from: daysAgo(n), to: daysAgo(0) }))}
            >
              Last {n} days
            </ActionButton>
          ))}
        </div>
      </FilterBar>

      {loading && !data ? (
        <Spinner />
      ) : !data ? null : (
        <div className="space-y-6">
          <p className="text-xs text-slate-500">
            Data as of {fmtGst(data.generatedAt)} · staff views and repeated self-views are excluded.
          </p>

          {data.exceptions && (
            <SectionCard title="Needs attention now">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                <ExceptionTile
                  label="Overdue responses"
                  value={data.exceptions.overdueResponses}
                  href={leadsHref({ response: "overdue", dateFrom: "", dateTo: "" })}
                />
                <ExceptionTile
                  label="Overdue follow-ups"
                  value={data.exceptions.overdueFollowUps}
                  href={leadsHref({ followUp: "overdue", dateFrom: "", dateTo: "" })}
                />
                <ExceptionTile
                  label="Reviews over 48 h"
                  value={data.exceptions.reviewsOverdue}
                  href="/admin/listing-approvals"
                />
                <ExceptionTile
                  label="Availability not reconfirmed"
                  value={data.exceptions.availabilityOverdue}
                  href={listingsHref({ flagged: "true" })}
                />
                <ExceptionTile
                  label="Expired but still live"
                  value={data.exceptions.expiredButLive}
                  href={listingsHref({ flagged: "true" })}
                />
                <ExceptionTile
                  label="Rejected deal claims"
                  value={data.exceptions.rejectedDeals}
                  href="/admin/deals?status=REJECTED"
                />
              </div>
            </SectionCard>
          )}

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatTile label="Impressions" value={fmtNumber(data.performance.impressions)} />
            <StatTile
              label="Listing views"
              value={fmtNumber(data.performance.views)}
              hint={`CTR ${fmtPercent(data.performance.clickThroughRate)}`}
            />
            <StatTile label="Contact clicks" value={fmtNumber(data.performance.contacts)} />
            <StatTile
              label="Enquiries"
              value={fmtNumber(data.performance.enquiries)}
              hint={`${data.leads.duplicates} duplicates excluded`}
            />
            <StatTile
              label="Enquiry conversion"
              value={fmtPercent(data.performance.conversionRate)}
              hint="Enquiries ÷ views"
            />
            <StatTile label="Qualified rate" value={fmtPercent(data.leads.qualifiedRate)} />
          </div>

          {data.funnel && (
            <SectionCard title="Enquiry funnel">
              <div className="space-y-3">
                {data.funnel.map((s, i) => {
                  const top = Math.max(1, data.funnel[0].count, ...data.funnel.map((x) => x.count));
                  const prev = i > 0 ? data.funnel[i - 1].count : null;
                  return (
                    <div key={s.key} className="grid grid-cols-[140px_1fr_120px] items-center gap-4 text-sm">
                      <span className="text-slate-700">{s.label}</span>
                      <div className="h-6 bg-slate-50">
                        <div
                          className="h-full bg-gold/80"
                          style={{ width: `${Math.max(s.count ? 1 : 0, (s.count / top) * 100)}%` }}
                        />
                      </div>
                      <span className="text-right">
                        <span className="font-medium text-luxury-black">{fmtNumber(s.count)}</span>
                        {prev ? (
                          <span className="text-xs text-slate-500 ml-2">{fmtPercent(s.count / prev)}</span>
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500 mt-3">
                Percentages are of the step above. Responded = a logged call, WhatsApp, email or meeting.
              </p>
            </SectionCard>
          )}

          <SectionCard title="Daily views and enquiries">
            <div className="flex items-end gap-px h-44">
              {data.daily.map((d) => (
                <div
                  key={d.date}
                  className="flex-1 flex flex-col justify-end gap-px"
                  title={`${d.date}: ${d.views} views, ${d.enquiries} enquiries`}
                >
                  <div className="bg-slate-800/80 rounded-sm" style={{ height: `${(d.views / max) * 100}%` }} />
                  {d.enquiries > 0 && (
                    <div className="bg-gold rounded-sm" style={{ height: `${(d.enquiries / max) * 100}%` }} />
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-between text-xs text-slate-500 mt-2">
              <span>{data.daily[0]?.date}</span>
              <span>{data.daily[data.daily.length - 1]?.date}</span>
            </div>
          </SectionCard>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SectionCard title="Leads" actions={<DrillLink href={leadsHref()} />}>
              <Breakdown rows={data.leads.byStage} hrefFor={(k) => leadsHref({ stage: k })} />
              <div className="border-t border-slate-100 mt-4 pt-4 space-y-1 text-sm">
                <Line label="Response rate" value={fmtPercent(data.leads.responseRate)} />
                <Line label="Avg first response" value={fmtMinutes(data.leads.avgFirstResponseMinutes)} />
                <Line label="Won / lost" value={`${data.leads.won} / ${data.leads.lost}`} />
              </div>
            </SectionCard>
            <SectionCard title="Listings" actions={<DrillLink href={listingsHref({})} />}>
              <Breakdown rows={data.listings.byApproval} hrefFor={(k) => listingsHref({ approvalStatus: k })} />
              <div className="border-t border-slate-100 mt-4 pt-4">
                <Breakdown rows={data.listings.byPublication} hrefFor={(k) => listingsHref({ publicationStatus: k })} />
              </div>
              <p className="text-sm text-slate-600 mt-4">
                New in period: <span className="font-bold">{data.listings.newInRange}</span>
              </p>
            </SectionCard>
            <SectionCard title="Companies" actions={<DrillLink href="/admin/companies" />}>
              <Breakdown rows={data.companies.byStatus} hrefFor={(k) => `/admin/companies?status=${k}`} />
              <p className="text-sm text-slate-600 mt-4">
                New in period: <span className="font-bold">{data.companies.newInRange}</span>
              </p>
              <div className="border-t border-slate-100 mt-4 pt-4">
                <p className="text-[10px] uppercase tracking-widest font-medium text-slate-500 mb-2">
                  Listings by category
                </p>
                <Breakdown
                  rows={data.listings.byCategory}
                  labels={Object.fromEntries(CATEGORY_OPTIONS.map((o) => [o.value, o.label]))}
                  hrefFor={(k) => listingsHref({ category: k })}
                />
              </div>
            </SectionCard>
          </div>

          {data.verifiedDeals && (
            <SectionCard title="Verified MDB deals" actions={<DrillLink href="/admin/deals?status=APPROVED" />}>
              <p className="text-xs text-slate-500 mb-4">
                Only deals verified by the platform count. Transaction date within the period.
              </p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {data.verifiedDeals.totals.length ? (
                  <div className="space-y-1 text-sm">
                    {data.verifiedDeals.totals.map((t) => (
                      <Line
                        key={`${t.dealType}-${t.currency}`}
                        label={`${DEAL_TYPE_LABELS[t.dealType as keyof typeof DEAL_TYPE_LABELS] ?? humanize(t.dealType)} (${t.count})`}
                        value={fmtMoney(t.value, t.currency)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">No verified deals in this period.</p>
                )}
                {Object.keys(data.verifiedDeals.byStatus ?? {}).length > 0 && (
                  <Breakdown rows={data.verifiedDeals.byStatus} hrefFor={(k) => `/admin/deals?status=${k}`} />
                )}
              </div>
            </SectionCard>
          )}

          {data.companyComparison && (
            <SectionCard title="Company comparison">
              <ComparisonTable
                rows={data.companyComparison}
                first="Company"
                extra={{ header: "Live listings", value: (r) => fmtNumber(r.liveListings) }}
                nameHref={(r) => `/admin/companies/${r.id}`}
                enquiriesHref={(r) => leadsHref({ companyId: r.id })}
              />
            </SectionCard>
          )}

          {data.agentComparison && (
            <SectionCard title="Agent comparison">
              <ComparisonTable
                rows={data.agentComparison}
                first="Agent"
                nameHref={(r) => `/admin/users/${r.id}`}
                enquiriesHref={(r) => leadsHref({ assignedToId: r.id })}
              />
            </SectionCard>
          )}

          <SectionCard title="Top listings by enquiries">
            {data.topListings.length === 0 ? (
              <p className="text-sm text-slate-500">No views or enquiries in this period.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-widest text-slate-500">
                    <th className="py-2">Listing</th>
                    <th className="py-2">Company</th>
                    <th className="py-2">Views</th>
                    <th className="py-2">Enquiries</th>
                    <th className="py-2">Conversion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {data.topListings.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2">
                        <Link
                          href={`/admin/listings?listing=${l.id}`}
                          className="hover:text-luxury-gold underline-offset-2 hover:underline"
                        >
                          {l.title}
                        </Link>{" "}
                        <span className="text-xs text-slate-500">{l.publicRef}</span>
                      </td>
                      <td className="py-2">{l.company}</td>
                      <td className="py-2">{fmtNumber(l.views)}</td>
                      <td className="py-2">{fmtNumber(l.enquiries)}</td>
                      <td className="py-2">{fmtPercent(l.conversionRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}

function DrillLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-gray-500 hover:text-luxury-gold"
    >
      Open records <ArrowRight size={11} aria-hidden="true" />
    </Link>
  );
}

function ExceptionTile({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link
      href={href}
      className={
        "block p-4 border transition-colors hover:border-luxury-gold " +
        (value > 0 ? "border-rose-200 bg-rose-50/40" : "border-gray-100 bg-white")
      }
    >
      <p className="text-[10px] uppercase tracking-widest text-gray-500">{label}</p>
      <p className={`text-2xl font-serif mt-1 ${value > 0 ? "text-rose-600" : "text-luxury-black"}`}>
        {fmtNumber(value)}
      </p>
    </Link>
  );
}

type ComparisonRow = {
  id: string;
  name: string;
  enquiries: number;
  responseRate: number | null;
  avgFirstResponseMinutes: number | null;
  won: number;
  verifiedDeals: number;
  liveListings?: number;
};

function ComparisonTable({
  rows,
  first,
  extra,
  nameHref,
  enquiriesHref,
}: {
  rows: ComparisonRow[];
  first: string;
  extra?: { header: string; value: (r: ComparisonRow) => React.ReactNode };
  nameHref: (r: ComparisonRow) => string;
  enquiriesHref: (r: ComparisonRow) => string;
}) {
  if (!rows.length) return <p className="text-sm text-slate-500">No data in this period.</p>;
  const headers = [
    first,
    ...(extra ? [extra.header] : []),
    "Enquiries",
    "Answered in time",
    "Avg first response",
    "Won",
    "Verified deals",
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[720px]">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-widest text-slate-500">
            {headers.map((h) => (
              <th key={h} className="py-2 pr-4 font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="py-2 pr-4">
                <Link href={nameHref(r)} className="hover:text-luxury-gold underline-offset-2 hover:underline">
                  {r.name}
                </Link>
              </td>
              {extra && <td className="py-2 pr-4">{extra.value(r)}</td>}
              <td className="py-2 pr-4">
                <Link href={enquiriesHref(r)} className="hover:text-luxury-gold underline-offset-2 hover:underline">
                  {fmtNumber(r.enquiries)}
                </Link>
              </td>
              <td className="py-2 pr-4">{fmtPercent(r.responseRate)}</td>
              <td className="py-2 pr-4">{fmtMinutes(r.avgFirstResponseMinutes)}</td>
              <td className="py-2 pr-4">{fmtNumber(r.won)}</td>
              <td className="py-2 pr-4">{fmtNumber(r.verifiedDeals)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Breakdown({
  rows,
  labels,
  hrefFor,
}: {
  rows: Record<string, number>;
  labels?: Record<string, string>;
  hrefFor?: (key: string) => string;
}) {
  const entries = Object.entries(rows ?? {}).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, n]) => s + n, 0) || 1;
  if (entries.length === 0) return <p className="text-sm text-slate-500">No data.</p>;
  return (
    <div className="space-y-2">
      {entries.map(([key, n]) => (
        <div key={key}>
          <div className="flex justify-between text-sm">
            {hrefFor ? (
              <Link
                href={hrefFor(key)}
                className="text-slate-700 hover:text-luxury-gold underline-offset-2 hover:underline"
              >
                {labels?.[key] ?? humanize(key)}
              </Link>
            ) : (
              <span className="text-slate-700">{labels?.[key] ?? humanize(key)}</span>
            )}
            <span className="font-medium text-luxury-black">{n}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mt-1">
            <div className="h-full bg-gold" style={{ width: `${(n / total) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-luxury-black">{value}</span>
    </div>
  );
}
