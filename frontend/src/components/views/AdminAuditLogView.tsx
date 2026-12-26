"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, SectionCard } from "@/components/admin/Cards";
import { ExportButton } from "@/components/admin/ExportButton";
import { DateField, FilterBar, FilterSelect, SearchField } from "@/components/admin/Filters";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { Pill } from "@/components/admin/Pill";
import { Drawer } from "@/components/admin/Popups";
import { Spinner } from "@/components/admin/Spinner";
import { CATEGORY_OPTIONS } from "@/data/filterOptions";
import { auditChanges, auditLabel } from "@/lib/auditLabels";
import { usePagination } from "@/lib/usePagination";
import { cn } from "@/lib/utils/cn";
import { today } from "@/lib/utils/dates";
import { downloadCsv } from "@/lib/utils/downloadCsv";
import { filtersFromUrl } from "@/lib/utils/filtersFromUrl";
import { fmtGst, humanize } from "@/lib/utils/format";
import { onRowKey } from "@/lib/utils/rowKey";
import { AdminService } from "@/services/admin.service";
import type { AuditLog } from "@/types/api/admin";

type AuditEntry = {
  id: string;
  createdAt: string;
  action: string;
  entityType: string;
  entityId: string;
  companyId: string | null;
  companyName: string | null;
  recordLabel: string | null;
  severity: "major" | "minor";
  reason: string | null;
  previousValue: unknown;
  newValue: unknown;
  actor: { id: string; name: string; email: string; role: string } | null;
};

const emptyFilters = {
  action: "",
  entityType: "",
  entityId: "",
  companyId: "",
  actorId: "",
  category: "",
  severity: "",
  from: "",
  to: "",
};

const RECORD_TYPES = ["listing", "company", "user", "document", "deal", "lead", "invitation", "configuration"].map(
  (v) => ({
    value: v,
    label: humanize(v),
  }),
);

/** Where a record opens in the admin area. */
const recordHref = (e: Pick<AuditEntry, "entityType" | "entityId" | "companyId">) => {
  switch (e.entityType) {
    case "listing":
      return `/admin/listings?listing=${e.entityId}`;
    case "company":
      return `/admin/companies/${e.entityId}`;
    case "user":
      return `/admin/users/${e.entityId}`;
    case "deal":
      return `/admin/deals?deal=${e.entityId}`;
    case "lead":
      return `/admin/leads?lead=${e.entityId}`;
    case "document":
      return e.companyId ? `/admin/companies/${e.companyId}` : null;
    default:
      return null;
  }
};

/**
 * Audit Log (PDF Change 20): every recorded change, with who made it, when
 * (UAE time), the reason, and the values before and after.
 */
export default function AdminAuditLogView() {
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(() => filtersFromUrl(searchParams, emptyFilters));
  const paging = usePagination();
  const { page, pageSize, setPage } = paging;
  const [data, setData] = useState<AuditLog | null>(null);
  const [loading, setLoading] = useState(true);
  const [companies, setCompanies] = useState<{ value: string; label: string }[]>([]);
  const [open, setOpen] = useState<AuditEntry | null>(null);

  const setFilter = (key: keyof typeof emptyFilters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const load = useCallback(async () => {
    setLoading(true);
    const res = await AdminService.getAuditLog({ ...filters, page, limit: pageSize });
    if (res.success && res.data) setData(res.data);
    else toast.error(res.error || "Failed to load the audit log");
    setLoading(false);
  }, [filters, page, pageSize]);

  useEffect(() => {
    // Typing in the search box waits for a pause before asking the server.
    const t = setTimeout(load, filters.action ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, filters.action]);

  useEffect(() => {
    AdminService.getCompanies({ limit: 100, sort: "name" }).then(
      (r) => r.success && setCompanies((r.data?.companies ?? []).map((c) => ({ value: c.id, label: c.name }))),
    );
  }, []);

  const entries: AuditEntry[] = data?.entries ?? [];
  const actors: { id: string; name: string; email: string }[] = data?.actors ?? [];
  const actorName = useMemo(() => new Map(actors.map((a) => [a.id, a.name])), [actors]);

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title="Audit Log"
        subtitle="Every recorded change: who made it, when (UAE time), why, and what it was before and after."
        actions={
          <ExportButton onClick={() => downloadCsv("/admin/audit-log/export", filters, `audit-log-${today()}.csv`)} />
        }
      />

      <FilterBar
        onReset={() => {
          setFilters(emptyFilters);
          setPage(1);
        }}
      >
        <SearchField
          value={filters.action}
          onChange={(v) => setFilter("action", v)}
          placeholder="Event, e.g. approved or price"
        />
        <FilterSelect
          label="Type"
          value={filters.severity}
          onChange={(v) => setFilter("severity", v)}
          options={[
            { value: "major", label: "Major changes" },
            { value: "minor", label: "Minor changes" },
          ]}
        />
        <FilterSelect
          label="Record"
          value={filters.entityType}
          onChange={(v) => setFilter("entityType", v)}
          options={RECORD_TYPES}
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
          label="Person"
          value={filters.actorId}
          onChange={(v) => setFilter("actorId", v)}
          options={actors.map((a) => ({ value: a.id, label: a.name }))}
        />
        <DateField label="From" value={filters.from} onChange={(v) => setFilter("from", v)} />
        <DateField label="To" value={filters.to} onChange={(v) => setFilter("to", v)} />
      </FilterBar>

      {filters.entityId && (
        <div className="flex items-center gap-3 mb-4 text-sm text-gray-500">
          Showing one record only.
          <button
            type="button"
            onClick={() => setFilter("entityId", "")}
            className="text-[10px] uppercase tracking-widest text-luxury-gold hover:underline cursor-pointer"
          >
            Show all records
          </button>
        </div>
      )}

      {loading && !data ? (
        <Spinner />
      ) : entries.length === 0 ? (
        <EmptyState message="No recorded changes match these filters." />
      ) : (
        <div className={cn("bg-white border border-gray-100 overflow-x-auto", loading ? "opacity-60" : "")}>
          <table className="w-full text-left text-sm min-w-[1000px]">
            <thead>
              <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest text-slate-500">
                {["When (GST)", "Event", "Record", "Company", "By", "Reason"].map((h) => (
                  <th key={h} className="px-4 py-3 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {entries.map((e) => (
                <tr
                  key={e.id}
                  onClick={() => setOpen(e)}
                  onKeyDown={(k) => onRowKey(k, () => setOpen(e))}
                  tabIndex={0}
                  aria-label={`Open ${auditLabel(e.action)}`}
                  className="cursor-pointer hover:bg-slate-50/60 focus:outline-none focus-visible:bg-slate-50"
                >
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">{fmtGst(e.createdAt)}</td>
                  <td className="px-4 py-3 min-w-[200px]">
                    <p className="font-medium text-luxury-black">{auditLabel(e.action)}</p>
                    <Pill tone={e.severity === "major" ? "gold" : "slate"} className="mt-1">
                      {e.severity === "major" ? "Major" : "Minor"}
                    </Pill>
                  </td>
                  <td className="px-4 py-3">
                    <p className="truncate max-w-[260px]">
                      {e.recordLabel ?? `${humanize(e.entityType)} ${e.entityId.slice(-8).toUpperCase()}`}
                    </p>
                    <p className="text-xs text-slate-400">{humanize(e.entityType)}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{e.companyName ?? "—"}</td>
                  <td className="px-4 py-3">
                    <p className="text-luxury-black">{e.actor?.name ?? "System"}</p>
                    {e.actor && <p className="text-xs text-slate-400">{humanize(e.actor.role)}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-[240px] truncate">{e.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination paging={paging} total={data?.pagination?.total} />

      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? auditLabel(open.action) : ""}
        subtitle={open ? fmtGst(open.createdAt) : null}
        width="max-w-2xl"
      >
        {open && (
          <AuditDetails
            entry={open}
            actorName={actorName}
            onRecord={(id) => {
              setOpen(null);
              setFilter("entityId", id);
            }}
          />
        )}
      </Drawer>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-2 border-b border-gray-50 last:border-0 text-sm">
      <span className="text-[10px] uppercase tracking-widest text-gray-500 pt-0.5 shrink-0">{label}</span>
      <span className="text-right text-luxury-black min-w-0 break-words">{children}</span>
    </div>
  );
}

function AuditDetails({
  entry,
  actorName,
  onRecord,
}: {
  entry: AuditEntry;
  actorName: Map<string, string>;
  onRecord: (entityId: string) => void;
}) {
  const next =
    entry.newValue && typeof entry.newValue === "object"
      ? { ...(entry.newValue as Record<string, unknown>) }
      : entry.newValue;
  // The person who asked for a change, when someone else approved it.
  const requestedById =
    next && typeof next === "object"
      ? ((next as Record<string, unknown>).requestedById as string | undefined)
      : undefined;
  if (next && typeof next === "object") delete (next as Record<string, unknown>).requestedById;
  const changes = auditChanges(entry.previousValue, next);
  const href = recordHref(entry);

  return (
    <div className="space-y-6">
      <SectionCard title="Event">
        <Row label="Type">{entry.severity === "major" ? "Major change" : "Minor change"}</Row>
        <Row label="Record">
          {href ? (
            <Link href={href} className="underline underline-offset-2 hover:text-luxury-gold">
              {entry.recordLabel ?? humanize(entry.entityType)}
            </Link>
          ) : (
            (entry.recordLabel ?? humanize(entry.entityType))
          )}
        </Row>
        <Row label="Record ID">{entry.entityId}</Row>
        {entry.companyName && (
          <Row label="Company">
            <Link
              href={`/admin/companies/${entry.companyId ?? entry.entityId}`}
              className="underline underline-offset-2 hover:text-luxury-gold"
            >
              {entry.companyName}
            </Link>
          </Row>
        )}
        {requestedById && <Row label="Requested by">{actorName.get(requestedById) ?? requestedById}</Row>}
        <Row label={requestedById ? "Approved by" : "Done by"}>
          {entry.actor ? `${entry.actor.name} (${humanize(entry.actor.role)})` : "System"}
        </Row>
        <Row label="When">{fmtGst(entry.createdAt)}</Row>
        {entry.reason && <Row label="Reason">{entry.reason}</Row>}
      </SectionCard>

      <SectionCard title="What changed">
        {changes.length ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-widest text-gray-500 text-left">
                <th className="py-2 pr-4 font-bold">Field</th>
                <th className="py-2 pr-4 font-bold">Before</th>
                <th className="py-2 font-bold">After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {changes.map((c) => (
                <tr key={c.key} className="align-top">
                  <td className="py-2 pr-4 text-gray-500 whitespace-nowrap">{c.label}</td>
                  <td className="py-2 pr-4 text-gray-500 break-words max-w-[220px]">{c.from}</td>
                  <td className="py-2 text-luxury-black break-words max-w-[220px]">{c.to}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState message="No field values were recorded for this event." />
        )}
      </SectionCard>

      <button
        type="button"
        onClick={() => onRecord(entry.entityId)}
        className="text-[10px] uppercase tracking-widest text-gray-500 hover:text-luxury-gold cursor-pointer"
      >
        All changes to this record →
      </button>
    </div>
  );
}
