"use client";

import { ExternalLink, FileText } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState, SectionCard, StatTile } from "@/components/admin/Cards";
import { FilterBar, FilterSelect, SearchField } from "@/components/admin/Filters";
import LeadDetailDrawer from "@/components/admin/LeadDetailDrawer";
import { Pagination } from "@/components/admin/Navigation";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pill } from "@/components/admin/Pill";
import { Drawer } from "@/components/admin/Popups";
import { ReasonModal } from "@/components/admin/ReasonModal";
import { Spinner } from "@/components/admin/Spinner";
import { CATEGORY_OPTIONS } from "@/data/filterOptions";
import { filtersFromUrl } from "@/lib/utils/filtersFromUrl";
import { fmtDate, fmtGst, fmtMoney } from "@/lib/utils/format";
import { onRowKey } from "@/lib/utils/rowKey";
import {
  DEAL_STATUS_LABELS,
  DEAL_TYPE_LABELS,
  type DealClaim,
  type DealQueue,
  DealService,
  type DealStatus,
} from "@/services/deal.service";

const STATUS_TONE: Record<DealStatus, "amber" | "red" | "green" | "slate"> = {
  SUBMITTED: "amber",
  MORE_INFO_REQUIRED: "slate",
  APPROVED: "green",
  REJECTED: "red",
};

const emptyFilters = { status: "SUBMITTED", category: "", search: "" };
type Decision = "APPROVED" | "REJECTED" | "MORE_INFO_REQUIRED";

/**
 * Verified MDB-generated transactions: closed deals reported by companies,
 * checked here against the original My Dubai Broker enquiry and the evidence.
 */
export default function AdminDealsView() {
  const searchParams = useSearchParams();
  // A Reports link can open a status straight away (e.g. ?status=APPROVED).
  const [filters, setFilters] = useState(() => filtersFromUrl(searchParams, emptyFilters));
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DealQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(searchParams.get("deal"));

  const setFilter = (key: keyof typeof emptyFilters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const load = useCallback(async () => {
    setLoading(true);
    const res = await DealService.reviewQueue({ ...filters, page, limit: 25 });
    if (res.success && res.data) setData(res.data);
    else toast.error(res.error || "Failed to load deals");
    setLoading(false);
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const s = data?.summary ?? {};
  const claims = data?.claims ?? [];

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title="Verified Deals"
        subtitle="Closed deals reported by companies. Only deals from My Dubai Broker enquiries, approved here, count as verified."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {(["SUBMITTED", "MORE_INFO_REQUIRED", "APPROVED", "REJECTED"] as DealStatus[]).map((st) => (
          <StatTile
            key={st}
            label={DEAL_STATUS_LABELS[st]}
            value={s[st] ?? 0}
            tone={st === "SUBMITTED" && (s[st] ?? 0) > 0 ? "amber" : st === "APPROVED" ? "green" : "slate"}
            onClick={() => setFilter("status", filters.status === st ? "" : st)}
            active={filters.status === st}
          />
        ))}
      </div>

      <FilterBar
        onReset={() => {
          setFilters({ ...emptyFilters, status: "" });
          setPage(1);
        }}
      >
        <SearchField
          value={filters.search}
          onChange={(v) => setFilter("search", v)}
          placeholder="Listing, reference, company or agent"
        />
        <FilterSelect
          label="Status"
          value={filters.status}
          onChange={(v) => setFilter("status", v)}
          options={(Object.keys(DEAL_STATUS_LABELS) as DealStatus[]).map((v) => ({
            value: v,
            label: DEAL_STATUS_LABELS[v],
          }))}
        />
        <FilterSelect
          label="Category"
          value={filters.category}
          onChange={(v) => setFilter("category", v)}
          options={CATEGORY_OPTIONS}
        />
      </FilterBar>

      {loading && !data ? (
        <Spinner />
      ) : claims.length === 0 ? (
        <EmptyState message="No deals match these filters." />
      ) : (
        <div className="bg-white border border-gray-100 overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[960px]">
            <thead>
              <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest text-slate-500">
                {["Reported", "Listing", "Company", "Agent", "Deal", "Value", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {claims.map((c) => (
                <tr
                  key={c.id}
                  tabIndex={0}
                  onClick={() => setOpenId(c.id)}
                  onKeyDown={(e) => onRowKey(e, () => setOpenId(c.id))}
                  aria-label={`Open deal on ${c.listing.title}`}
                  className="cursor-pointer hover:bg-slate-50/60 focus:outline-none focus-visible:bg-slate-50"
                >
                  <td className="px-4 py-3 whitespace-nowrap">{fmtDate(c.createdAt)}</td>
                  <td className="px-4 py-3">
                    <p className="truncate max-w-[240px]">{c.listing.title}</p>
                    <p className="text-xs text-slate-500">{c.listing.publicRef}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{c.company.name}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{c.agent.name}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {DEAL_TYPE_LABELS[c.dealType]} · {fmtDate(c.transactionDate)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{fmtMoney(c.value, c.currency)}</td>
                  <td className="px-4 py-3">
                    <Pill tone={STATUS_TONE[c.status]}>{DEAL_STATUS_LABELS[c.status]}</Pill>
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

      <DealDrawer id={openId} onClose={() => setOpenId(null)} onDecided={load} />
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

function DealDrawer({ id, onClose, onDecided }: { id: string | null; onClose: () => void; onDecided: () => void }) {
  const [claim, setClaim] = useState<DealClaim | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [openingFile, setOpeningFile] = useState<number | null>(null);
  const [leadOpen, setLeadOpen] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: loads when another deal is opened
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setClaim(null);
    DealService.get(id).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setClaim(res.data);
      else {
        toast.error(res.error || "Could not open this deal");
        onClose();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  /**
   * Evidence opens through a short-lived private link; each opening is logged.
   *
   * Browsers only allow a new tab straight from a click, and the link is
   * fetched after the click. So the tab is opened first (during the click) and
   * sent to the file when the link arrives. It is opened without "noopener"
   * because that option hides the tab from this page; the tab's link back to
   * this page is cut by hand instead, which keeps the same protection.
   */
  const openFile = async (index: number) => {
    if (!claim || openingFile !== null) return;
    const tab = window.open("about:blank", "_blank");
    if (tab) {
      tab.opener = null;
      try {
        tab.document.title = "Opening file…";
        tab.document.body.style.cssText = "font-family:system-ui,sans-serif;color:#6b7280;padding:2rem";
        tab.document.body.textContent = "Opening the file…";
      } catch {
        // The waiting text is optional.
      }
    }
    setOpeningFile(index);
    const res = await DealService.evidenceLink(claim.id, index);
    setOpeningFile(null);

    if (!res.success || !res.data?.url) {
      if (tab && !tab.closed) tab.close();
      toast.error(res.error || "Could not open the file");
      return;
    }
    const url = res.data.url;
    if (tab && !tab.closed) {
      tab.location.replace(url);
      return;
    }
    // The browser blocked the new tab (or it was closed): a second click on
    // the toast is a fresh click, which the browser allows.
    toast.error("Your browser blocked the new tab.", {
      description: "Allow pop-ups for this site, or open the file from here.",
      action: { label: "Open file", onClick: () => window.open(url, "_blank", "noopener,noreferrer") },
      duration: 15000,
    });
  };

  const decide = async (reason: string) => {
    if (!claim || !decision) return false;
    const res = await DealService.decide(claim.id, decision, reason || undefined);
    if (!res.success || !res.data) {
      toast.error(res.error || "Could not save the decision");
      return false;
    }
    setClaim(res.data);
    toast.success(
      decision === "APPROVED"
        ? "Deal verified"
        : decision === "REJECTED"
          ? "Deal rejected"
          : "More information requested",
    );
    onDecided();
    return true;
  };

  const open = claim && (claim.status === "SUBMITTED" || claim.status === "MORE_INFO_REQUIRED");

  return (
    <>
      <Drawer
        open={!!id}
        onClose={onClose}
        title={claim ? `${DEAL_TYPE_LABELS[claim.dealType]} · ${fmtMoney(claim.value, claim.currency)}` : "Deal"}
        subtitle={claim ? <Pill tone={STATUS_TONE[claim.status]}>{DEAL_STATUS_LABELS[claim.status]}</Pill> : null}
        footer={
          open ? (
            <div className="flex flex-wrap justify-end gap-3">
              <ActionButton size="md" tone="danger" onClick={() => setDecision("REJECTED")}>
                Reject
              </ActionButton>
              {claim?.status === "SUBMITTED" && (
                <ActionButton size="md" onClick={() => setDecision("MORE_INFO_REQUIRED")}>
                  Ask for more evidence
                </ActionButton>
              )}
              <ActionButton size="md" tone="gold" onClick={() => setDecision("APPROVED")}>
                Verify deal
              </ActionButton>
            </div>
          ) : null
        }
      >
        {!claim ? (
          <Spinner />
        ) : (
          <div className="space-y-6">
            {claim.status === "MORE_INFO_REQUIRED" && (
              <p className="text-sm bg-slate-50 border border-slate-100 p-4">
                Waiting for the company to send more information: {claim.decisionReason}
              </p>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <SectionCard title="Transaction">
                <Row label="Type">{DEAL_TYPE_LABELS[claim.dealType]}</Row>
                <Row label="Value">{fmtMoney(claim.value, claim.currency)}</Row>
                <Row label="Date">{fmtDate(claim.transactionDate)}</Row>
                <Row label="Agent credited">{claim.agent.name}</Row>
                <Row label="Reported by">
                  {claim.submittedBy.name} · {fmtGst(claim.createdAt)}
                </Row>
                {claim.notes && <p className="mt-3 text-sm text-gray-600 whitespace-pre-wrap">{claim.notes}</p>}
              </SectionCard>

              <SectionCard title="My Dubai Broker enquiry">
                <Row label="Enquiry">
                  <button
                    type="button"
                    onClick={() => setLeadOpen(true)}
                    className="underline underline-offset-2 hover:text-luxury-gold"
                  >
                    #{claim.lead.id.slice(-8).toUpperCase()} · {claim.lead.customerName}
                  </button>
                </Row>
                <Row label="Received">{fmtGst(claim.lead.createdAt)}</Row>
                <Row label="Listing">
                  <Link
                    href={`/admin/listings?listing=${claim.listing.id}`}
                    className="underline underline-offset-2 hover:text-luxury-gold"
                  >
                    {claim.listing.title}
                  </Link>
                  <span className="block text-xs text-gray-400">{claim.listing.publicRef}</span>
                </Row>
                <Row label="Company">
                  <Link
                    href={`/admin/companies/${claim.company.id}`}
                    className="underline underline-offset-2 hover:text-luxury-gold"
                  >
                    {claim.company.name}
                  </Link>
                </Row>
                <Row label="Checks">
                  {claim.lead.isDuplicate ? (
                    <Pill tone="red">Repeat enquiry</Pill>
                  ) : new Date(claim.transactionDate).getTime() >=
                    new Date(claim.lead.createdAt).getTime() - 86400000 ? (
                    <Pill tone="green">Deal after the enquiry</Pill>
                  ) : (
                    <Pill tone="red">Deal before the enquiry</Pill>
                  )}
                </Row>
              </SectionCard>
            </div>

            <SectionCard title={`Evidence (${claim.evidence.length})`}>
              <p className="text-xs text-gray-400 mb-3">Private files. Each opening is recorded.</p>
              <ul className="divide-y divide-gray-50">
                {claim.evidence.map((f) => (
                  <li key={f.index} className="py-2 flex items-center gap-3 text-sm">
                    <FileText size={14} className="text-gray-400 shrink-0" aria-hidden="true" />
                    <span className="flex-1 truncate">{f.name}</span>
                    <ActionButton onClick={() => openFile(f.index)} loading={openingFile === f.index}>
                      <ExternalLink size={12} aria-hidden="true" /> Open
                    </ActionButton>
                  </li>
                ))}
              </ul>
            </SectionCard>

            {claim.reviewer && (
              <SectionCard title="Decision">
                <Row label="By">{claim.reviewer.name}</Row>
                <Row label="When">{fmtGst(claim.reviewedAt)}</Row>
                {claim.decisionReason && (
                  <p className="mt-3 text-sm text-gray-600 whitespace-pre-wrap">{claim.decisionReason}</p>
                )}
              </SectionCard>
            )}
          </div>
        )}
      </Drawer>

      <ReasonModal
        open={!!decision}
        title={
          decision === "APPROVED"
            ? "Verify this deal?"
            : decision === "REJECTED"
              ? "Reject this deal"
              : "Ask for more evidence"
        }
        description={
          decision === "APPROVED"
            ? "It will count toward the company's and agent's verified MDB-generated transactions."
            : "The company sees this reason."
        }
        reasonLabel={decision === "APPROVED" ? "Note to the company" : "Reason"}
        reasonRequired={decision !== "APPROVED"}
        confirmLabel={decision === "APPROVED" ? "Verify deal" : decision === "REJECTED" ? "Reject" : "Send request"}
        tone={decision === "REJECTED" ? "danger" : decision === "APPROVED" ? "gold" : "dark"}
        onClose={() => setDecision(null)}
        onConfirm={decide}
      />

      <LeadDetailDrawer leadId={leadOpen && claim ? claim.lead.id : null} onClose={() => setLeadOpen(false)} />
    </>
  );
}
