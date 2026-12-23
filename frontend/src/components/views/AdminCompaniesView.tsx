"use client";

import { AlertTriangle, Building2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState, StatTile } from "@/components/admin/Cards";
import { CompanyDrawer } from "@/components/admin/CompanyDrawer";
import { ExportButton } from "@/components/admin/ExportButton";
import { DateField, FilterBar, FilterSelect, SearchField } from "@/components/admin/Filters";
import { Pagination } from "@/components/admin/Navigation";
import { overviewBack, PageHeader } from "@/components/admin/PageHeader";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { ReasonModal } from "@/components/admin/ReasonModal";
import { ReviewerSelect } from "@/components/admin/ReviewerSelect";
import { Spinner } from "@/components/admin/Spinner";
import { ACTION_LABEL, actionsFor, DECISIONS, type Decision } from "@/data/companyDecisions";
import { CATEGORY_NAMES, CATEGORY_OPTIONS, COMPANY_STATUS_OPTIONS } from "@/data/filterOptions";
import { type Reviewer, saveCompanyReviewer } from "@/lib/saveCompanyReviewer";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { cn } from "@/lib/utils/cn";
import { today } from "@/lib/utils/dates";
import { downloadCsv } from "@/lib/utils/downloadCsv";
import { filtersFromUrl } from "@/lib/utils/filtersFromUrl";
import { fmtAge, fmtDate } from "@/lib/utils/format";
import { AdminService } from "@/services/admin.service";
import type { AdminCompanies, AdminCompanyDetail, AdminCompanyRow } from "@/types/api/admin";
import { UserRole } from "@/types/enums";

const AWAITING = ["SUBMITTED", "PENDING_REVIEW"];

const emptyFilters = { search: "", status: "", category: "", reviewerId: "", dateFrom: "", dateTo: "", sort: "oldest" };

export default function AdminCompaniesView() {
  // Super admins assign reviewers; a reviewer only sees what is assigned to them.
  const isSuperAdmin = useCurrentUser().role === UserRole.SUPER_ADMIN;
  const searchParams = useSearchParams();
  // Opened from an Overview card: start with its filter (e.g. ?status=AWAITING).
  const [filters, setFilters] = useState(() => filtersFromUrl(searchParams, emptyFilters));
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminCompanies | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [decision, setDecision] = useState<{ company: AdminCompanyRow | AdminCompanyDetail; status: Decision } | null>(
    null,
  );
  // Opened from a notification (?company=…): show that company straight away.
  const linkedCompanyId = searchParams.get("company");
  useEffect(() => {
    if (linkedCompanyId) setSelectedId(linkedCompanyId);
  }, [linkedCompanyId]);

  const setFilter = (key: keyof typeof emptyFilters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const load = useCallback(async () => {
    setLoading(true);
    const res = await AdminService.getCompanies({ ...filters, page, limit: 20 });
    if (res.success && res.data) setData(res.data);
    else toast.error(res.error || "Failed to load companies");
    setLoading(false);
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    AdminService.getReviewers().then((res) => res.success && res.data && setReviewers(res.data));
  }, [isSuperAdmin]);

  const assignReviewer = async (companyId: string, reviewerId: string | null) => {
    const ok = await saveCompanyReviewer(companyId, reviewerId);
    if (ok) {
      // Update the row in place instead of reloading the whole table.
      const reviewer = reviewers.find((r) => r.id === reviewerId) ?? null;
      setData((d) =>
        d
          ? {
              ...d,
              companies: d.companies.map((c) => (c.id === companyId ? { ...c, assignedReviewer: reviewer } : c)),
            }
          : d,
      );
    }
    return ok;
  };

  const confirmDecision = async (reason: string, internalNote: string) => {
    if (!decision) return false;
    const res = await AdminService.updateCompanyStatus(
      decision.company.id,
      decision.status,
      reason || undefined,
      internalNote,
    );
    if (!res.success) {
      toast.error(res.error || "Failed to update company");
      return false;
    }
    toast.success(DECISIONS[decision.status].success);
    load();
    return true;
  };

  const companies = data?.companies ?? [];
  const reviewerOptions = [
    { value: "unassigned", label: "Unassigned" },
    ...reviewers.map((r) => ({ value: r.id, label: r.name })),
  ];

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        back={overviewBack(searchParams)}
        title="Company Approvals"
        subtitle={
          isSuperAdmin
            ? "Review applications, documents and decisions for every partner company."
            : "Companies assigned to you for review."
        }
        actions={
          <ExportButton
            onClick={() =>
              downloadCsv(
                "/admin/reports/export/companies",
                { from: filters.dateFrom, to: filters.dateTo },
                `companies-${today()}.csv`,
              )
            }
          />
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatTile label="Shown" value={data?.pagination?.total ?? "—"} />
        <StatTile
          label="Overdue reviews"
          value={data?.summary?.overdue ?? "—"}
          tone={(data?.summary?.overdue ?? 0) > 0 ? "red" : "slate"}
          hint="Waiting more than 48 hours"
        />
        <StatTile
          label="Awaiting decision"
          value={companies.filter((c) => AWAITING.includes(c.status)).length}
          hint="On this page"
        />
        {isSuperAdmin ? (
          <StatTile
            label="Unassigned"
            value={companies.filter((c) => !c.assignedReviewer).length}
            hint="On this page"
          />
        ) : (
          <StatTile label="Assigned to you" value={data?.pagination?.total ?? "—"} />
        )}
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
          placeholder="Company, email or owner email"
        />
        <FilterSelect
          label="Status"
          value={filters.status}
          onChange={(v) => setFilter("status", v)}
          options={[{ value: "AWAITING", label: "Awaiting decision" }, ...COMPANY_STATUS_OPTIONS]}
        />
        <FilterSelect
          label="Category"
          value={filters.category}
          onChange={(v) => setFilter("category", v)}
          options={CATEGORY_OPTIONS}
        />
        {isSuperAdmin && (
          <FilterSelect
            label="Reviewer"
            value={filters.reviewerId}
            onChange={(v) => setFilter("reviewerId", v)}
            options={reviewerOptions}
          />
        )}
        <DateField label="Created from" value={filters.dateFrom} onChange={(v) => setFilter("dateFrom", v)} />
        <DateField label="Created to" value={filters.dateTo} onChange={(v) => setFilter("dateTo", v)} />
        <FilterSelect
          label="Sort"
          value={filters.sort}
          allLabel={null}
          onChange={(v) => setFilter("sort", v)}
          options={[
            { value: "oldest", label: "Oldest first" },
            { value: "newest", label: "Newest first" },
            { value: "name", label: "Name A–Z" },
          ]}
        />
      </FilterBar>

      {loading && !data ? (
        <Spinner />
      ) : companies.length === 0 ? (
        <EmptyState message="No companies match these filters." />
      ) : (
        <div className="bg-white border border-gray-100 overflow-x-auto">
          <table className="w-full text-left min-w-[1100px]">
            <thead>
              <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest text-slate-500">
                <th className="px-5 py-4 font-medium">Company</th>
                <th className="px-5 py-4 font-medium">Category</th>
                {isSuperAdmin && <th className="px-5 py-4 font-medium">Reviewer</th>}
                <th className="px-5 py-4 font-medium">Submitted</th>
                <th className="px-5 py-4 font-medium">Waiting</th>
                <th className="px-5 py-4 font-medium">Status</th>
                <th className="px-5 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {companies.map((c) => (
                <tr key={c.id} className={cn("hover:bg-slate-50/50", c.overdue && "bg-rose-50/30")}>
                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className="flex items-center gap-3 text-left"
                    >
                      <div className="w-10 h-10 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                        {c.companyLogoUrl ? (
                          <img
                            loading="lazy"
                            decoding="async"
                            src={c.companyLogoUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Building2 size={18} className="text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-luxury-black hover:text-luxury-gold truncate max-w-[220px]">
                          {c.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate max-w-[220px]">
                          {c.users?.[0]?.email ?? c.contactEmail ?? "—"}
                        </p>
                      </div>
                    </button>
                  </td>
                  <td className="px-5 py-4">
                    <Pill>{(c.category && CATEGORY_NAMES[c.category]) ?? "—"}</Pill>
                  </td>
                  {isSuperAdmin && (
                    <td className="px-5 py-4">
                      <ReviewerSelect
                        value={c.assignedReviewer?.id}
                        reviewers={reviewers}
                        onSave={(id) => assignReviewer(c.id, id)}
                        className="w-44"
                        ariaLabel={`Reviewer for ${c.name}`}
                      />
                    </td>
                  )}
                  <td className="px-5 py-4 text-sm text-slate-700">
                    {fmtDate(c.onboardingCompletedAt ?? c.createdAt)}
                  </td>
                  <td className="px-5 py-4">
                    {AWAITING.includes(c.status) ? (
                      <span
                        className={cn(
                          "text-sm font-medium flex items-center gap-1.5",
                          c.overdue ? "text-rose-600" : "text-slate-700",
                        )}
                      >
                        {c.overdue && <AlertTriangle size={14} />}
                        {fmtAge(c.ageHours)}
                        {c.overdue && <Pill tone="red">Overdue</Pill>}
                      </span>
                    ) : (
                      <span className="text-slate-400 text-sm">—</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <StatusPill status={c.status} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-1.5 flex-wrap">
                      {actionsFor(c.status).map((a) => (
                        <ActionButton
                          key={a}
                          tone={
                            a === "APPROVED" ? "gold" : a === "REJECTED" || a === "SUSPENDED" ? "danger" : "outline"
                          }
                          onClick={() => setDecision({ company: c, status: a })}
                        >
                          {c.status === "SUSPENDED" && a === "APPROVED" ? "Reactivate" : ACTION_LABEL[a]}
                        </ActionButton>
                      ))}
                      <ActionButton onClick={() => setSelectedId(c.id)}>Open</ActionButton>
                    </div>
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

      {selectedId && (
        <CompanyDrawer
          companyId={selectedId}
          canAssign={isSuperAdmin}
          reviewers={reviewers}
          onClose={() => setSelectedId(null)}
          onDecision={(company, status) => setDecision({ company, status })}
          onChanged={load}
        />
      )}

      <ReasonModal
        open={!!decision}
        title={decision ? DECISIONS[decision.status].title : ""}
        description={
          decision && (
            <>
              <span className="font-medium text-luxury-black">{decision.company.name}</span>
              {DECISIONS[decision.status].reasonRequired
                ? " — the reason is shown to the partner and saved in the decision history."
                : " — an optional message is shown to the partner."}
            </>
          )
        }
        confirmLabel={decision ? DECISIONS[decision.status].confirm : ""}
        reasonLabel={decision ? DECISIONS[decision.status].reasonLabel : ""}
        reasonRequired={decision ? DECISIONS[decision.status].reasonRequired : true}
        tone={decision ? DECISIONS[decision.status].tone : "dark"}
        withInternalNote
        onConfirm={confirmDecision}
        onClose={() => setDecision(null)}
      />
    </div>
  );
}
