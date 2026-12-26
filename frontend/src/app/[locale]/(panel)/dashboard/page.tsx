"use client";

import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { SectionCard, StatGrid, StatTile } from "@/components/admin/Cards";
import { DateField, FilterBar, FilterSearchSelect } from "@/components/admin/Filters";
import { Tabs } from "@/components/admin/Navigation";
import { PageHeader } from "@/components/admin/PageHeader";
import { PagedList } from "@/components/admin/Pagination";
import { Pill } from "@/components/admin/Pill";
import { Spinner } from "@/components/admin/Spinner";
import { ListingCards } from "@/components/dashboard/ListingCards";
import Button from "@/components/ui/Button";
import { useCompanyListings } from "@/lib/useCompanyListings";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { cn } from "@/lib/utils/cn";
import { daysAgo } from "@/lib/utils/dates";
import { fmtDate, fmtDateTime, fmtMinutes, fmtNumber, fmtPercent, humanize } from "@/lib/utils/format";
import { CompanyService } from "@/services/company.service";
import type { CompanyDashboard, DashboardMetric } from "@/types/api/company";
import { COMPANY_MANAGEMENT_ROLES, LEAD_ROLES, LISTING_CREATE_ROLES } from "@/types/enums";

/**
 * Company dashboard (plan Sections 5–6). Owners and managers get the full
 * operating centre; agents, coordinators and viewers get the parts that
 * apply to their role, scoped as the backend decides.
 */
export default function DashboardPage() {
  const { role: userRole } = useCurrentUser();
  const canManageCompany = !!userRole && COMPANY_MANAGEMENT_ROLES.includes(userRole);
  const canSeeLeads = !!userRole && LEAD_ROLES.includes(userRole);
  const canCreateListing = !!userRole && LISTING_CREATE_ROLES.includes(userRole);

  const [filters, setFilters] = useState({ from: daysAgo(30), to: daysAgo(0), agentId: "" });
  const [dashboard, setDashboard] = useState<CompanyDashboard | null>(null);
  // Team members for the Agent filter (owners, managers, viewers); kept while the dashboard reloads.
  const [team, setTeam] = useState<{ id: string; name: string; role: string; active: boolean }[]>([]);
  // Deleted listings stay on record; they are shown under their own tab.
  const [listingTab, setListingTab] = useState<"ACTIVE" | "DELETED">("ACTIVE");
  const listings = useCompanyListings({ state: listingTab, creatorId: filters.agentId });
  const { setPage } = listings.paging;

  const loadDashboard = useCallback(async () => {
    if (!userRole) return;
    if (filters.from && filters.to && filters.from > filters.to) {
      toast.error("The start date must be before the end date.");
      return;
    }
    const res = await CompanyService.getDashboard(filters);
    if (res.success && res.data) {
      setDashboard(res.data);
      setTeam(res.data.team);
    } else toast.error(res.error || "Failed to load dashboard");
  }, [userRole, filters]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const d = dashboard;
  const ownScope = d?.scope === "own";

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title={canManageCompany ? "Overview" : "My Overview"}
        subtitle={
          canManageCompany
            ? "What is live, what needs attention and how your listings perform."
            : "Your listings, leads and next actions."
        }
        actions={
          canCreateListing && (
            <Link href="/listings">
              <Button variant="dark" className="h-10 px-6 text-[10px] tracking-widest">
                <Plus className="w-3 h-3 mr-2" /> Create Listing
              </Button>
            </Link>
          )
        }
      />

      <FilterBar>
        <DateField label="From" value={filters.from} onChange={(v) => setFilters((f) => ({ ...f, from: v }))} />
        <DateField label="To" value={filters.to} onChange={(v) => setFilters((f) => ({ ...f, to: v }))} />
        {team.length > 0 && (
          <FilterSearchSelect
            label="Agent"
            value={filters.agentId}
            onChange={(v) => {
              setFilters((f) => ({ ...f, agentId: v }));
              setPage(1);
            }}
            allLabel="All agents"
            searchPlaceholder="Search agents"
            options={team.map((m) => ({
              value: m.id,
              label: m.name,
              hint: m.active ? humanize(m.role) : "Deactivated",
            }))}
          />
        )}
      </FilterBar>
      {d?.agent && (
        <p className="-mt-3 mb-6 text-sm text-gray-600">
          Showing <span className="font-medium text-luxury-black">{d.agent.name}</span>&rsquo;s listings, enquiries and
          actions.
        </p>
      )}

      {!d ? (
        <Spinner />
      ) : (
        <div className="space-y-6 mb-10">
          {/* Listing state */}
          <StatGrid>
            <StatTile label={ownScope ? "My live listings" : "Live listings"} value={d.counts.live} tone="green" />
            <StatTile label="Drafts" value={d.counts.draft} />
            <StatTile label="Pending review" value={d.counts.pendingReview} />
            <StatTile
              label="Changes required"
              value={d.counts.changesRequired}
              tone={d.counts.changesRequired ? "amber" : "slate"}
            />
            <StatTile label="Rejected" value={d.counts.rejected} tone={d.counts.rejected ? "red" : "slate"} />
            <StatTile
              label="Expiring (30 days)"
              value={d.counts.expiring}
              tone={d.counts.expiring ? "amber" : "slate"}
            />
            {d.counts.newEnquiries != null && (
              <StatTile
                label="New enquiries"
                value={d.counts.newEnquiries}
                tone={d.counts.newEnquiries ? "amber" : "slate"}
              />
            )}
          </StatGrid>

          {/* Performance */}
          <StatGrid>
            <StatTile
              label="Views"
              value={fmtNumber(d.performance.views)}
              hint={`${fmtDate(filters.from)} – ${fmtDate(filters.to)}`}
            />
            <StatTile label="Enquiries" value={fmtNumber(d.performance.enquiries)} />
            <StatTile
              label="Enquiry conversion"
              value={fmtPercent(d.performance.conversionRate)}
              hint="Enquiries ÷ views"
            />
            <StatTile
              label="Avg first response"
              value={fmtMinutes(d.performance.avgFirstResponseMinutes)}
              hint={`Response window ${fmtMinutes(d.company.leadSlaMinutes)}`}
            />
          </StatGrid>

          {/* Action required */}
          <SectionCard title="Action required">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {d.actionRequired.map((a) => (
                <div
                  key={a.key}
                  className={cn(
                    "p-4 border",
                    a.count > 0 ? "border-amber-200 bg-amber-50/40" : "border-slate-100 bg-slate-50/40",
                  )}
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[11px] uppercase tracking-widest font-bold text-slate-700">{a.title}</p>
                    <Pill tone={a.count > 0 ? "amber" : "green"}>{a.count > 0 ? a.count : "OK"}</Pill>
                  </div>
                  <p className="text-sm text-slate-700">{a.count > 0 ? a.description : "Nothing to do here."}</p>
                  {a.items?.length > 0 && (
                    <ul className="mt-3 space-y-1">
                      {a.items.map((item) => (
                        <li key={item.id}>
                          <Link
                            href={item.href}
                            className="text-sm text-slate-900 hover:text-gold flex items-center gap-1"
                          >
                            <ArrowRight size={12} className="shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                          {item.detail && <p className="text-xs text-slate-500 ml-4 line-clamp-2">{item.detail}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {/* Listings: right below Action required */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <h3 className="text-[11px] uppercase tracking-widest font-medium text-gray-500">
          {canManageCompany ? "Company listings" : "My listings"}
        </h3>
        <Tabs<"ACTIVE" | "DELETED">
          active={listingTab}
          onChange={(next) => {
            setListingTab(next);
            setPage(1);
          }}
          tabs={[
            { key: "ACTIVE", label: "Active", count: listings.data?.counts.ACTIVE ?? 0 },
            { key: "DELETED", label: "Deleted", count: listings.data?.counts.DELETED ?? 0 },
          ]}
        />
      </div>
      <ListingCards
        {...listings}
        emptyMessage={
          listingTab === "DELETED"
            ? "No deleted listings. Listings you delete stay here as history."
            : canCreateListing
              ? "No listings yet. Create your first listing."
              : "No listings yet."
        }
      />

      {d && (
        <div className="space-y-6 mt-10">
          {/* Agent / own work */}
          {canSeeLeads && !canManageCompany && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SectionCard
                title="Today's new leads"
                actions={
                  <Link href="/dashboard/leads" className="text-xs font-bold text-gold">
                    All leads
                  </Link>
                }
              >
                <LinkList items={d.todayLeads} empty="No new leads today." />
              </SectionCard>
              <SectionCard title="Waiting for your response">
                <LinkList items={d.overdueLeads} empty="Every lead has been answered." />
              </SectionCard>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard title="Top listings by enquiries">
              <MetricList items={d.topListings} empty="No views or enquiries in this period yet." />
            </SectionCard>
            <SectionCard title="High views, low enquiries">
              <MetricList items={d.highViewsLowConversion} empty="No listings with many views and few enquiries." />
            </SectionCard>
          </div>

          {canManageCompany && (
            <SectionCard
              title="Agent response performance"
              actions={d.unassignedLeads ? <Pill tone="amber">{d.unassignedLeads} unassigned leads</Pill> : null}
            >
              {d.agentResponse.length === 0 ? (
                <p className="text-sm text-slate-500">No enquiries in this period.</p>
              ) : (
                <PagedList items={d.agentResponse}>
                  {(shown) => (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-[10px] uppercase tracking-widest text-slate-500">
                          <th className="py-2">Agent</th>
                          <th className="py-2">Leads</th>
                          <th className="py-2">Answered in time</th>
                          <th className="py-2">Avg first response</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {shown.map((a) => (
                          <tr key={a.id}>
                            <td className="py-2 font-medium">{a.name}</td>
                            <td className="py-2">{a.leads}</td>
                            <td className="py-2">{fmtPercent(a.responseRate)}</td>
                            <td className="py-2">{fmtMinutes(a.avgFirstResponseMinutes)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </PagedList>
              )}
            </SectionCard>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard title="Upcoming expiries">
              <div className="space-y-3">
                {d.expiries.map((e) => (
                  <div key={e.days}>
                    <p className="text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-1">
                      Next {e.days} days · {e.listings.length + e.documents.length}
                    </p>
                    {e.listings.length + e.documents.length === 0 ? (
                      <p className="text-sm text-slate-400">Nothing expiring.</p>
                    ) : (
                      <PagedList
                        items={[
                          ...e.listings.map((l) => ({ ...l, document: false })),
                          ...e.documents.map((doc) => ({ ...doc, href: null, document: true })),
                        ]}
                      >
                        {(shown) => (
                          <ul className="space-y-1 text-sm">
                            {shown.map((item) => (
                              <li key={item.id} className={cn(item.document && "capitalize")}>
                                {item.href ? (
                                  <Link href={item.href} className="hover:text-gold">
                                    {item.label}
                                  </Link>
                                ) : (
                                  item.label
                                )}{" "}
                                <span className="whitespace-nowrap text-slate-500 normal-case">
                                  · {item.document && "document · "}
                                  {fmtDate(item.date)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </PagedList>
                    )}
                  </div>
                ))}
              </div>
            </SectionCard>
            <SectionCard title="Recent activity">
              {d.recentActivity.length === 0 ? (
                <p className="text-sm text-slate-500">No activity yet.</p>
              ) : (
                <PagedList items={d.recentActivity}>
                  {(shown) => (
                    <ul className="space-y-3">
                      {shown.map((a) => (
                        <li key={`${a.at}-${a.title}-${a.href}`} className="text-sm">
                          <Link href={a.href} className="text-slate-900 hover:text-gold">
                            {a.title}
                          </Link>
                          {a.detail && <p className="text-xs text-slate-600">{a.detail}</p>}
                          <p className="text-xs text-slate-500">
                            {fmtDateTime(a.at)}
                            {a.actor ? ` · ${a.actor}` : ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </PagedList>
              )}
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
}

function LinkList({ items, empty }: { items?: { id: string; label: string; href: string }[] | null; empty: string }) {
  if (!items || items.length === 0) return <p className="text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i.id}>
          <Link href={i.href} className="text-sm text-slate-900 hover:text-gold flex items-center gap-1">
            <ArrowRight size={12} /> {i.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function MetricList({ items, empty }: { items: DashboardMetric[]; empty: string }) {
  if (!items || items.length === 0) return <p className="text-sm text-slate-500">{empty}</p>;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-[10px] uppercase tracking-widest text-slate-500">
          <th className="py-2">Listing</th>
          <th className="py-2">Views</th>
          <th className="py-2">Enquiries</th>
          <th className="py-2">Conversion</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50">
        {items.map((l) => (
          <tr key={l.id}>
            <td className="py-2">
              <Link href={l.href} className="hover:text-gold">
                {l.label}
              </Link>
            </td>
            <td className="py-2">{fmtNumber(l.views)}</td>
            <td className="py-2">{fmtNumber(l.enquiries)}</td>
            <td className="py-2">{fmtPercent(l.conversionRate)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
