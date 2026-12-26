"use client";

import { ExternalLink, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { actionLinkClass } from "@/components/admin/ActionButton";
import { EmptyState, SectionCard, StatGrid, StatTile } from "@/components/admin/Cards";
import LeadDetailDrawer from "@/components/admin/LeadDetailDrawer";
import { Tabs } from "@/components/admin/Navigation";
import { BackLink } from "@/components/admin/PageHeader";
import { PagedList } from "@/components/admin/Pagination";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { Spinner } from "@/components/admin/Spinner";
import { auditChanges, auditLabel, auditSeverity } from "@/lib/auditLabels";
import { fmtDate, fmtGst, fmtMinutes, fmtMoney, fmtPercent, humanize } from "@/lib/utils/format";
import { AdminService } from "@/services/admin.service";
import { DEAL_STATUS_LABELS, DEAL_TYPE_LABELS } from "@/services/deal.service";
import type { Company360 } from "@/types/api/admin";

type Tab = "overview" | "documents" | "team" | "listings" | "leads" | "deals" | "timeline";
const LISTING_TABS = [
  { key: "live", label: "Live" },
  { key: "pending", label: "In review / draft" },
  { key: "paused", label: "Paused / unpublished" },
  { key: "soldOut", label: "Sold out" },
  { key: "rejected", label: "Rejected" },
  { key: "deleted", label: "Deleted" },
] as const;
type ListingTab = (typeof LISTING_TABS)[number]["key"];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-2 border-b border-gray-50 last:border-0 text-sm">
      <span className="text-[10px] uppercase tracking-widest text-gray-500 pt-0.5 shrink-0">{label}</span>
      <span className="text-right text-luxury-black min-w-0 break-words">{children}</span>
    </div>
  );
}

/** Company 360: one company's identity, documents, team, listings, enquiries, verified deals and history. */
export default function AdminCompany360View({ id }: { id: string }) {
  const [data, setData] = useState<Company360 | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [listingTab, setListingTab] = useState<ListingTab>("live");
  const [openLeadId, setOpenLeadId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    AdminService.getCompany360(id).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setData(res.data);
      else {
        toast.error(res.error || "Could not open this company");
        setFailed(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const rows = useMemo(
    () => (data ? data.listings.rows.filter((l) => l.state === listingTab) : []),
    [data, listingTab],
  );

  if (failed) {
    return (
      <div className="animate-fade-in-up">
        <BackLink href="/admin/companies" label="Company approvals" />
        <EmptyState message="This company could not be opened. It may not exist, or it is not assigned to you." />
      </div>
    );
  }
  if (!data) return <Spinner />;
  const c = data.company;

  const verifiedSales = data.deals.totals.filter((t) => t.dealType === "SALE");
  const verifiedRentals = data.deals.totals.filter((t) => t.dealType !== "SALE");

  return (
    <div className="animate-fade-in-up">
      <BackLink href="/admin/companies" label="Company approvals" />
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div className="flex items-center gap-5 min-w-0">
          {c.companyLogoUrl ? (
            <img src={c.companyLogoUrl} alt="" className="w-16 h-16 object-contain border border-gray-100 bg-white" />
          ) : (
            <div className="w-16 h-16 bg-luxury-black text-luxury-gold flex items-center justify-center font-serif text-xl">
              {c.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-4xl font-serif text-luxury-black mb-2 truncate">{c.name}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-400">
              <StatusPill status={c.status} />
              <Pill>{humanize(c.category)}</Pill>
              <span>Registered {fmtDate(c.createdAt)}</span>
            </div>
          </div>
        </div>
        <Link href={`/admin/companies?company=${c.id}`} className={actionLinkClass("dark", "md")}>
          Review and decisions
        </Link>
      </div>

      <Tabs
        className="mb-8"
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "documents", label: "Documents", count: c.documents.length },
          { key: "team", label: "Team", count: data.team.length },
          { key: "listings", label: "Listings", count: data.listings.rows.length },
          { key: "leads", label: "Enquiries", count: data.leads.total },
          { key: "deals", label: "Verified deals", count: data.deals.claims.length },
          { key: "timeline", label: "Activity" },
        ]}
      />

      {tab === "overview" && (
        <div className="space-y-6">
          <StatGrid>
            <StatTile
              label="Live listings"
              value={data.listings.counts.live}
              tone="green"
              onClick={() => {
                setTab("listings");
                setListingTab("live");
              }}
            />
            <StatTile label="Enquiries (90 days)" value={data.leads.total} onClick={() => setTab("leads")} />
            <StatTile
              label="Avg first response"
              value={fmtMinutes(data.leads.avgFirstResponseMinutes)}
              hint={`Window ${fmtMinutes(data.leads.slaMinutes)} · answered in time ${fmtPercent(data.leads.responseRate)}`}
            />
            <StatTile
              label="Overdue responses"
              value={data.leads.overdue}
              tone={data.leads.overdue ? "red" : "slate"}
              onClick={() => setTab("leads")}
            />
          </StatGrid>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SectionCard title="Identity">
              <Row label="Email">{c.contactEmail ?? "—"}</Row>
              <Row label="Phone">{c.contactPhone ?? "—"}</Row>
              <Row label="Address">{c.address ?? "—"}</Row>
              <Row label="Website">{c.websiteUrl ?? "—"}</Row>
              <Row label="Languages">{c.languages?.length ? c.languages.join(", ") : "—"}</Row>
              <Row label="Office hours">
                {c.officeHoursStart && c.officeHoursEnd ? `${c.officeHoursStart}–${c.officeHoursEnd}` : "—"}
              </Row>
              {c.description && <p className="mt-3 text-sm text-gray-600">{c.description}</p>}
            </SectionCard>
            <SectionCard title="Verification">
              <Row label="Status">
                <StatusPill status={c.status} />
              </Row>
              <Row label="Reviewer">{c.assignedReviewer?.name ?? "Unassigned"}</Row>
              <Row label="Documents">
                {c.documents.filter((d) => d.status === "VALID").length} of {c.documents.length} valid
              </Row>
              {c.rejectionReason && <Row label="Last reason">{c.rejectionReason}</Row>}
              <Row label="Verified deals">
                {verifiedSales.length || verifiedRentals.length
                  ? [...verifiedSales, ...verifiedRentals]
                      .map(
                        (t) =>
                          `${t.count} ${DEAL_TYPE_LABELS[t.dealType as keyof typeof DEAL_TYPE_LABELS].toLowerCase()} · ${fmtMoney(t.value, t.currency)}`,
                      )
                      .join(" / ")
                  : "None yet"}
              </Row>
            </SectionCard>
          </div>
          <SectionCard title="Review history">
            {c.statusHistory?.length ? (
              <ul className="divide-y divide-gray-50">
                {c.statusHistory.slice(0, 10).map((h) => (
                  <li key={h.id} className="py-2 text-sm flex justify-between gap-4">
                    <span>
                      {humanize(h.fromStatus) || "—"} →{" "}
                      <span className="text-luxury-black">{humanize(h.toStatus)}</span>
                      {h.reason && <span className="block text-xs text-gray-500">{h.reason}</span>}
                    </span>
                    <span className="text-xs text-gray-400 text-right shrink-0">
                      {h.actorName ?? "—"}
                      <br />
                      {fmtGst(h.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No review history yet." />
            )}
          </SectionCard>
        </div>
      )}

      {tab === "documents" && (
        <SectionCard title="Licences and documents">
          <p className="text-xs text-gray-400 mb-3">Private files, visible to platform staff only.</p>
          {c.documents.length ? (
            <ul className="divide-y divide-gray-50">
              {c.documents.map((d) => (
                <li key={d.id} className="py-3 flex flex-wrap items-center gap-4 text-sm">
                  <FileText size={16} className="text-gray-400" aria-hidden="true" />
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-luxury-black">{humanize(d.documentType)}</p>
                    <p className="text-xs text-gray-500">
                      {[d.documentNumber, d.issuingAuthority, d.expiryDate ? `expires ${fmtDate(d.expiryDate)}` : null]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                  </div>
                  <StatusPill status={d.status} />
                  {d.viewUrl && (
                    <a href={d.viewUrl} target="_blank" rel="noopener noreferrer" className={actionLinkClass()}>
                      <ExternalLink size={12} aria-hidden="true" /> Open
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="No documents uploaded." />
          )}
        </SectionCard>
      )}

      {tab === "team" && (
        <PagedList items={data.team}>
          {(shown) => (
            <div className="bg-white border border-gray-100 overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[820px]">
                <thead>
                  <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest text-slate-500">
                    {["Member", "Role", "Status", "Listings (live)", "Enquiries (open)", "Avg first response", ""].map(
                      (h) => (
                        <th key={h} className="px-4 py-3 font-bold">
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {shown.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="text-luxury-black">{u.name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">{humanize(u.role)}</td>
                      <td className="px-4 py-3">
                        {u.banned ? <Pill tone="red">Deactivated</Pill> : <Pill tone="green">Active</Pill>}
                      </td>
                      <td className="px-4 py-3">
                        {u.listings.total} ({u.listings.live})
                      </td>
                      <td className="px-4 py-3">
                        {u.leads.total} ({u.leads.open})
                      </td>
                      <td className="px-4 py-3">{fmtMinutes(u.leads.avgFirstResponseMinutes)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/users/${u.id}`}
                          className="text-[10px] uppercase tracking-widest text-gray-500 hover:text-luxury-gold"
                        >
                          Profile
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PagedList>
      )}

      {tab === "listings" && (
        <>
          <Tabs
            className="mb-6"
            active={listingTab}
            onChange={setListingTab}
            tabs={LISTING_TABS.map((t) => ({ key: t.key, label: t.label, count: data.listings.counts[t.key] ?? 0 }))}
          />
          {rows.length === 0 ? (
            <EmptyState message="No listings here." />
          ) : (
            <PagedList key={listingTab} items={rows}>
              {(shown) => (
                <div className="bg-white border border-gray-100 divide-y divide-slate-50">
                  {shown.map((l) => (
                    <Link
                      key={l.id}
                      href={`/admin/listings?listing=${l.id}`}
                      className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50/60 text-sm"
                    >
                      {l.photo ? (
                        <img src={l.photo} alt="" loading="lazy" className="w-16 h-12 object-cover bg-gray-100" />
                      ) : (
                        <div className="w-16 h-12 bg-gray-100" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-luxury-black">{l.title}</p>
                        <p className="text-xs text-slate-500">
                          {l.publicRef} · {l.agent?.name} · {l.leads} enquiries
                        </p>
                      </div>
                      {l.hasPendingChanges && <Pill tone="amber">Edits waiting</Pill>}
                      <StatusPill status={l.approvalStatus} />
                      <span className="w-32 text-right whitespace-nowrap">
                        {l.price != null ? fmtMoney(l.price, l.currency) : "—"}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </PagedList>
          )}
        </>
      )}

      {tab === "leads" && (
        <div className="space-y-6">
          <StatGrid>
            <StatTile label="Open enquiries" value={data.leads.open} />
            <StatTile
              label="Answered in time"
              value={fmtPercent(data.leads.responseRate)}
              hint={`Window ${fmtMinutes(data.leads.slaMinutes)}`}
            />
            <StatTile
              label="Overdue responses"
              value={data.leads.overdue}
              tone={data.leads.overdue ? "red" : "slate"}
            />
            <StatTile
              label="Overdue follow-ups"
              value={data.leads.followUpsOverdue}
              tone={data.leads.followUpsOverdue ? "amber" : "slate"}
            />
          </StatGrid>
          <div className="flex justify-end">
            <Link
              href={`/admin/leads?companyId=${c.id}`}
              className="text-[10px] uppercase tracking-widest text-gray-500 hover:text-luxury-gold"
            >
              All enquiries in Leads →
            </Link>
          </div>
          {data.leads.recent.length === 0 ? (
            <EmptyState message="No enquiries yet." />
          ) : (
            <PagedList items={data.leads.recent}>
              {(shown) => (
                <div className="bg-white border border-gray-100 divide-y divide-slate-50">
                  {shown.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setOpenLeadId(l.id)}
                      className="w-full text-left flex items-center gap-4 px-4 py-3 hover:bg-slate-50/60 text-sm"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-luxury-black">{l.customerName}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {l.listing.title} · {l.listing.publicRef} · {l.assignedTo?.name ?? "Unassigned"}
                        </p>
                      </div>
                      <span className="text-xs text-gray-400 whitespace-nowrap">{fmtGst(l.createdAt)}</span>
                      <StatusPill status={l.stage} />
                    </button>
                  ))}
                </div>
              )}
            </PagedList>
          )}
        </div>
      )}

      {tab === "deals" &&
        (data.deals.claims.length === 0 ? (
          <EmptyState message="No closed deals reported yet." />
        ) : (
          <PagedList items={data.deals.claims}>
            {(shown) => (
              <div className="bg-white border border-gray-100 divide-y divide-slate-50">
                {shown.map((d) => (
                  <Link
                    key={d.id}
                    href={`/admin/deals?deal=${d.id}`}
                    className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50/60 text-sm"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-luxury-black">{d.listing.title}</p>
                      <p className="text-xs text-slate-500">
                        {DEAL_TYPE_LABELS[d.dealType as keyof typeof DEAL_TYPE_LABELS]} · {d.agent.name} ·{" "}
                        {fmtDate(d.createdAt)}
                      </p>
                    </div>
                    <span className="whitespace-nowrap">{fmtMoney(d.value, d.currency)}</span>
                    <Pill tone={d.status === "APPROVED" ? "green" : d.status === "REJECTED" ? "red" : "amber"}>
                      {DEAL_STATUS_LABELS[d.status as keyof typeof DEAL_STATUS_LABELS]}
                    </Pill>
                  </Link>
                ))}
              </div>
            )}
          </PagedList>
        ))}

      {tab === "timeline" && (
        <SectionCard>
          {data.timeline.length === 0 ? (
            <EmptyState message="No activity recorded yet." />
          ) : (
            <PagedList items={data.timeline}>
              {(shown) => (
                <ol className="relative border-l border-gray-100 ml-2">
                  {shown.map((e, i) => {
                    const changes = auditChanges(e.previousValue, e.newValue);
                    return (
                      <li key={`${e.at}-${e.action}-${i}`} className="ml-5 pb-5 last:pb-0">
                        <span
                          className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ${auditSeverity(e.action) === "major" ? "bg-luxury-gold" : "bg-gray-300"}`}
                          aria-hidden="true"
                        />
                        <p className="text-sm text-luxury-black">
                          {e.kind === "status"
                            ? e.action.replace("company.status", "Company status")
                            : auditLabel(e.action)}
                        </p>
                        {changes.length > 0 && (
                          <p className="text-xs text-gray-500 mt-0.5">
                            {changes.map((ch) => `${ch.label}: ${ch.from} → ${ch.to}`).join(" · ")}
                          </p>
                        )}
                        {e.reason && <p className="text-xs text-gray-500 mt-0.5">“{e.reason}”</p>}
                        <p className="text-xs text-gray-400 mt-0.5">
                          {e.actor ?? "System"} · {fmtGst(e.at)}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </PagedList>
          )}
        </SectionCard>
      )}

      <LeadDetailDrawer leadId={openLeadId} onClose={() => setOpenLeadId(null)} />
    </div>
  );
}
