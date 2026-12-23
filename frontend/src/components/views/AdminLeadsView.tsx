"use client";

import { AlertTriangle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState, StatTile } from "@/components/admin/Cards";
import { ExportButton } from "@/components/admin/ExportButton";
import { DateField, FilterBar, FilterSelect, SearchField } from "@/components/admin/Filters";
import LeadDetailDrawer from "@/components/admin/LeadDetailDrawer";
import { Pagination } from "@/components/admin/Navigation";
import { overviewBack, PageHeader } from "@/components/admin/PageHeader";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { Spinner } from "@/components/admin/Spinner";
import { CATEGORY_OPTIONS, LEAD_STAGE_OPTIONS } from "@/data/filterOptions";
import { cn } from "@/lib/utils/cn";
import { today } from "@/lib/utils/dates";
import { downloadCsv } from "@/lib/utils/downloadCsv";
import { filtersFromUrl } from "@/lib/utils/filtersFromUrl";
import { fmtDateTime, fmtGst, fmtMinutes, fmtPercent } from "@/lib/utils/format";
import { onRowKey } from "@/lib/utils/rowKey";
import { AdminService } from "@/services/admin.service";
import type { AdminLeads } from "@/types/api/admin";

const emptyFilters = {
  search: "",
  companyId: "",
  category: "",
  stage: "",
  assignedToId: "",
  source: "",
  response: "",
  followUp: "",
  dateFrom: "",
  dateTo: "",
};

/** Platform-wide enquiry volume, routing health and response times (Super Admin). */
export default function AdminLeadsView() {
  const searchParams = useSearchParams();
  // Opened from an Overview card: start with its filter (e.g. ?response=unanswered).
  const [filters, setFilters] = useState(() => filtersFromUrl(searchParams, emptyFilters));
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminLeads | null>(null);
  const [loading, setLoading] = useState(true);
  const [companies, setCompanies] = useState<{ value: string; label: string }[]>([]);
  // Opened lead (full timeline); a notification link can open one straight away.
  const [openLeadId, setOpenLeadId] = useState<string | null>(searchParams.get("lead"));

  const setFilter = (key: keyof typeof emptyFilters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const load = useCallback(async () => {
    setLoading(true);
    const res = await AdminService.getLeads({ ...filters, page, limit: 25 });
    if (res.success && res.data) setData(res.data);
    else toast.error(res.error || "Failed to load leads");
    setLoading(false);
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    AdminService.getCompanies({ limit: 100, sort: "name" }).then(
      (r) => r.success && setCompanies((r.data?.companies ?? []).map((c) => ({ value: c.id, label: c.name }))),
    );
  }, []);

  const s = data?.summary;
  const leads = data?.leads ?? [];

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        back={overviewBack(searchParams)}
        title="Leads"
        subtitle="Enquiry volume, routing and response times across every company."
        actions={
          <ExportButton
            onClick={() =>
              downloadCsv(
                "/admin/reports/export/leads",
                { companyId: filters.companyId, from: filters.dateFrom, to: filters.dateTo },
                `leads-${today()}.csv`,
              )
            }
          />
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <StatTile label="Total enquiries" value={s?.total ?? "—"} />
        <StatTile
          label="New"
          value={s?.newLeads ?? "—"}
          onClick={() => setFilter("stage", "NEW")}
          active={filters.stage === "NEW"}
        />
        <StatTile
          label="Unassigned"
          value={s?.unassigned ?? "—"}
          tone={(s?.unassigned ?? 0) > 0 ? "amber" : "slate"}
          onClick={() => setFilter("assignedToId", "unassigned")}
          active={filters.assignedToId === "unassigned"}
        />
        <StatTile
          label="Overdue response"
          value={s?.overdue ?? "—"}
          tone={(s?.overdue ?? 0) > 0 ? "red" : "slate"}
          onClick={() => setFilter("response", filters.response === "overdue" ? "" : "overdue")}
          active={filters.response === "overdue"}
          hint="No response within the company window"
        />
        <StatTile label="Response rate" value={fmtPercent(s?.responseRate)} hint="Answered within the window" />
        <StatTile
          label="Avg first response"
          value={<span className="text-2xl">{fmtMinutes(s?.avgFirstResponseMinutes)}</span>}
        />
      </div>

      <FilterBar
        onReset={() => {
          setFilters(emptyFilters);
          setPage(1);
        }}
      >
        <SearchField
          value={filters.search}
          onChange={(v) => setFilter("search", v)}
          placeholder="Customer, email, phone or listing"
        />
        <FilterSelect
          label="Company"
          value={filters.companyId}
          onChange={(v) => setFilter("companyId", v)}
          options={companies}
        />
        <FilterSelect
          label="Category"
          value={filters.category}
          onChange={(v) => setFilter("category", v)}
          options={CATEGORY_OPTIONS}
        />
        <FilterSelect
          label="Stage"
          value={filters.stage}
          onChange={(v) => setFilter("stage", v)}
          options={LEAD_STAGE_OPTIONS}
        />
        <FilterSelect
          label="Assignment"
          value={filters.assignedToId}
          onChange={(v) => setFilter("assignedToId", v)}
          options={[
            { value: "unassigned", label: "Unassigned" },
            ...((s?.agents ?? []) as { id: string; name: string }[]).map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
        <FilterSelect
          label="Source"
          value={filters.source}
          onChange={(v) => setFilter("source", v)}
          options={((s?.sources ?? []) as string[]).map((v) => ({ value: v, label: v }))}
        />
        <FilterSelect
          label="Follow-up"
          value={filters.followUp}
          onChange={(v) => setFilter("followUp", v)}
          options={[
            { value: "overdue", label: "Overdue" },
            { value: "today", label: "Due today" },
            { value: "upcoming", label: "Upcoming" },
          ]}
        />
        <FilterSelect
          label="Response"
          value={filters.response}
          onChange={(v) => setFilter("response", v)}
          options={[
            { value: "unanswered", label: "Not answered yet" },
            { value: "overdue", label: "Overdue" },
            { value: "answered", label: "Answered" },
          ]}
        />
        <DateField label="From" value={filters.dateFrom} onChange={(v) => setFilter("dateFrom", v)} />
        <DateField label="To" value={filters.dateTo} onChange={(v) => setFilter("dateTo", v)} />
      </FilterBar>

      {s?.byStage && Object.keys(s.byStage).length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          {LEAD_STAGE_OPTIONS.map((o) => (
            <button
              type="button"
              key={o.value}
              onClick={() => setFilter("stage", filters.stage === o.value ? "" : o.value)}
              className={cn(
                "px-3 py-1.5 rounded-full border text-xs font-bold",
                filters.stage === o.value ? "border-gold bg-gold/10 text-slate-900" : "border-gray-200 text-slate-600",
              )}
            >
              {o.label} · {s.byStage[o.value] ?? 0}
            </button>
          ))}
        </div>
      )}

      {loading && !data ? (
        <Spinner />
      ) : leads.length === 0 ? (
        <EmptyState message="No enquiries match these filters." />
      ) : (
        <div className="bg-white border border-gray-100 overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[1100px]">
            <thead>
              <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest text-slate-500">
                {[
                  "Received",
                  "Customer",
                  "Listing",
                  "Company",
                  "Assigned to",
                  "Stage",
                  "First response",
                  "Next follow-up",
                  "Source",
                ].map((h) => (
                  <th key={h} className="px-4 py-3 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {leads.map((l) => (
                <tr
                  key={l.id}
                  onClick={() => setOpenLeadId(l.id)}
                  onKeyDown={(e) => onRowKey(e, () => setOpenLeadId(l.id))}
                  tabIndex={0}
                  aria-label={`Open enquiry from ${l.customerName}`}
                  className={cn(
                    "cursor-pointer hover:bg-slate-50/60 focus:outline-none focus-visible:bg-slate-50",
                    l.overdue ? "bg-rose-50/30" : "",
                  )}
                >
                  <td className="px-4 py-3 whitespace-nowrap">
                    {fmtDateTime(l.createdAt)}
                    <span className="block text-xs text-slate-400">#{String(l.id).slice(-8).toUpperCase()}</span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-luxury-black">
                      {l.customerName} {l.isDuplicate && <Pill tone="amber">Duplicate</Pill>}
                    </p>
                    <p className="text-xs text-slate-500">
                      {[l.customerEmail, l.customerPhone].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="truncate max-w-[220px]">{l.listing?.title}</p>
                    <p className="text-xs text-slate-500">{l.listing?.publicRef}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{l.company?.name}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {l.assignedTo ? (
                      <>
                        {l.assignedTo.name} {l.assignedTo.banned && <Pill tone="red">Deactivated</Pill>}
                      </>
                    ) : (
                      <Pill tone="amber">Unassigned</Pill>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={l.stage} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {l.responseMinutes != null ? (
                      <span className={l.respondedWithinSla ? "text-emerald-700" : "text-amber-700"}>
                        {fmtMinutes(l.responseMinutes)}
                      </span>
                    ) : l.overdue ? (
                      <span
                        className="text-rose-600 font-bold flex items-center gap-1"
                        title={`Response window ${fmtMinutes(l.slaMinutes)}`}
                      >
                        <AlertTriangle size={14} /> Overdue {fmtMinutes(l.overdueMinutes)}
                      </span>
                    ) : (
                      <span className="text-slate-500">Waiting</span>
                    )}
                  </td>
                  <td
                    className={cn(
                      "px-4 py-3 whitespace-nowrap text-xs",
                      l.followUpOverdue ? "text-rose-600 font-bold" : "text-slate-600",
                    )}
                  >
                    {l.nextFollowUpAt ? fmtGst(l.nextFollowUpAt) : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-[180px] truncate">
                    {l.sourceForm ?? l.utmSource ?? l.sourcePage ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination
        page={page}
        totalPages={data?.pagination?.totalPages ?? 1}
        total={data?.pagination?.total}
        onChange={setPage}
      />
      <LeadDetailDrawer leadId={openLeadId} onClose={() => setOpenLeadId(null)} />
    </div>
  );
}
