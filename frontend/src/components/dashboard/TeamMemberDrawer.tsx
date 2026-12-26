"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState, SectionCard, StatGrid, StatTile } from "@/components/admin/Cards";
import { ACTIVITY_LABELS } from "@/components/admin/LeadDetailDrawer";
import { Tabs } from "@/components/admin/Navigation";
import { PagedList } from "@/components/admin/Pagination";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { Drawer } from "@/components/admin/Popups";
import { Spinner } from "@/components/admin/Spinner";
import { auditLabel } from "@/lib/auditLabels";
import { fmtDate, fmtGst, fmtMinutes, fmtPercent, humanize } from "@/lib/utils/format";
import { CompanyService } from "@/services/company.service";
import type { TeamMemberProfile } from "@/types/api/company";

type Tab = "overview" | "listings" | "leads" | "activity";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-2 border-b border-gray-50 last:border-0 text-sm">
      <span className="text-[10px] uppercase tracking-widest text-gray-500 pt-0.5 shrink-0">{label}</span>
      <span className="text-right text-luxury-black min-w-0 break-words">{children}</span>
    </div>
  );
}

/**
 * A team member's profile for the company owner / manager (Team page): what
 * is assigned to them (listings they own, leads assigned to them), how they
 * respond, and everything they did (lead work and account activity).
 */
export default function TeamMemberDrawer({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const [data, setData] = useState<TeamMemberProfile | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  // biome-ignore lint/correctness/useExhaustiveDependencies: loads when another person is opened
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setData(null);
    setTab("overview");
    CompanyService.getTeamMemberProfile(userId).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setData(res.data);
      else {
        toast.error(res.error || "Could not open this profile");
        onClose();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const u = data?.user;
  const activity = data ? timeline(data, u?.name) : [];

  return (
    <Drawer
      open={!!userId}
      onClose={onClose}
      title={u?.name ?? "Team member"}
      subtitle={
        u ? (
          <span className="flex flex-wrap items-center gap-2">
            <Pill>{humanize(u.role)}</Pill>
            {u.banned ? <Pill tone="red">Deactivated</Pill> : <Pill tone="green">Active</Pill>}
            <span>{u.email}</span>
          </span>
        ) : null
      }
    >
      {!data || !u ? (
        <Spinner />
      ) : (
        <div>
          <Tabs<Tab>
            className="mb-6"
            active={tab}
            onChange={setTab}
            tabs={[
              { key: "overview", label: "Overview" },
              { key: "listings", label: "Listings", count: data.listings.total },
              { key: "leads", label: "Leads", count: data.leadRows?.length ?? 0 },
              { key: "activity", label: "Activity", count: activity.length },
            ]}
          />

          {tab === "overview" && (
            <div className="space-y-6">
              <StatGrid>
                <StatTile
                  label="Listings (live)"
                  value={`${data.listings.total} (${data.listings.live})`}
                  hint={`${data.listings.pending} in draft or review`}
                />
                <StatTile label="Leads (90 days)" value={data.leads.total} hint={`${data.leads.open} open`} />
                <StatTile
                  label="Avg first response"
                  value={fmtMinutes(data.leads.avgFirstResponseMinutes)}
                  hint={`Answered in time ${fmtPercent(data.leads.responseRate)}`}
                />
                <StatTile
                  label="Overdue"
                  value={data.leads.overdue + data.leads.followUpsOverdue}
                  tone={data.leads.overdue + data.leads.followUpsOverdue ? "red" : "slate"}
                  hint={`${data.leads.overdue} responses · ${data.leads.followUpsOverdue} follow-ups`}
                />
              </StatGrid>

              <SectionCard title="Account">
                <Row label="Role">{humanize(u.role)}</Row>
                <Row label="Email">{u.email}</Row>
                <Row label="Phone">{u.phone ?? "—"}</Row>
                {u.brn && <Row label="BRN">{u.brn}</Row>}
                <Row label="Joined">{fmtDate(u.createdAt)}</Row>
                <Row label="Last active">{fmtGst(data.lastActiveAt)}</Row>
                {u.banned && u.banReason && <Row label="Deactivated because">{u.banReason}</Row>}
              </SectionCard>

              {Object.keys(data.leads.byStage ?? {}).length > 0 && (
                <SectionCard title="Leads by stage (90 days)">
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(data.leads.byStage as Record<string, number>).map(([stage, n]) => (
                      <span key={stage} className="inline-flex items-center gap-2">
                        <StatusPill status={stage} />
                        <span className="text-sm text-luxury-black">{n}</span>
                      </span>
                    ))}
                  </div>
                </SectionCard>
              )}
            </div>
          )}

          {tab === "listings" && (
            <SectionCard title="Listings">
              {data.listings.rows.length ? (
                <PagedList items={data.listings.rows}>
                  {(shown) => (
                    <ul className="divide-y divide-gray-50">
                      {shown.map((l) => (
                        <li key={l.id}>
                          <Link
                            href={`/listings/${l.id}`}
                            className="flex items-center gap-4 py-3 text-sm hover:text-luxury-gold"
                          >
                            <span className="flex-1 min-w-0">
                              <span className="block truncate text-luxury-black">{l.title}</span>
                              <span className="block text-xs text-gray-500">
                                {l.publicRef} · created {fmtDate(l.createdAt)}
                              </span>
                            </span>
                            {l.deletedAt ? (
                              <StatusPill status="DELETED" />
                            ) : (
                              <span className="flex items-center gap-2 shrink-0">
                                <StatusPill status={l.approvalStatus} />
                                {l.publicationStatus === "LIVE" && <StatusPill status="LIVE" />}
                              </span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </PagedList>
              ) : (
                <EmptyState message="No listings." />
              )}
              {data.listings.total > data.listings.rows.length && (
                <p className="text-xs text-gray-500 mt-3">Showing the {data.listings.rows.length} most recent.</p>
              )}
            </SectionCard>
          )}

          {tab === "leads" && (
            <SectionCard title="Leads assigned">
              {data.leadRows?.length ? (
                <PagedList items={data.leadRows}>
                  {(shown) => (
                    <ul className="divide-y divide-gray-50">
                      {shown.map((l) => (
                        <li key={l.id}>
                          <Link
                            href={`/dashboard/leads?lead=${l.id}`}
                            className="flex items-start gap-4 py-3 text-sm hover:text-luxury-gold"
                          >
                            <span className="flex-1 min-w-0">
                              <span className="block text-luxury-black">{l.customerName}</span>
                              <span className="block text-xs text-gray-500 truncate">
                                {l.listing?.title} · {l.listing?.publicRef}
                              </span>
                              <span className="block text-xs text-gray-500">
                                Received {fmtGst(l.createdAt)}
                                {l.nextFollowUpAt ? ` · next follow-up ${fmtGst(l.nextFollowUpAt)}` : ""}
                              </span>
                            </span>
                            <span className="flex flex-wrap justify-end gap-2 shrink-0">
                              <StatusPill status={l.stage} />
                              {l.isDuplicate && <Pill tone="amber">Repeat</Pill>}
                              {l.overdue && <Pill tone="red">Not answered</Pill>}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </PagedList>
              ) : (
                <EmptyState message="No leads assigned." />
              )}
            </SectionCard>
          )}

          {tab === "activity" && (
            <SectionCard title="Activity">
              {activity.length ? (
                <PagedList items={activity}>
                  {(shown) => (
                    <ol className="relative border-l border-gray-100 ml-2">
                      {shown.map((e) => (
                        <li key={e.key} className="ml-5 pb-5 last:pb-0">
                          <span
                            className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ${e.highlight ? "bg-luxury-gold" : "bg-gray-300"}`}
                            aria-hidden="true"
                          />
                          <p className="text-sm text-luxury-black">
                            {e.href ? (
                              <Link href={e.href} className="hover:text-luxury-gold">
                                {e.title}
                              </Link>
                            ) : (
                              e.title
                            )}
                          </p>
                          {e.note && (
                            <p className="text-sm text-gray-600 mt-0.5 whitespace-pre-wrap break-words">{e.note}</p>
                          )}
                          <p className="text-xs text-gray-500 mt-0.5">{fmtGst(e.at)}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </PagedList>
              ) : (
                <EmptyState message="No recorded activity yet." />
              )}
            </SectionCard>
          )}
        </div>
      )}
    </Drawer>
  );
}

const CONTACTS = new Set(["CALL", "WHATSAPP", "EMAIL", "MEETING"]);

/** Lead work (calls, notes, stage changes, follow-ups) and account events, newest first. */
function timeline(data: TeamMemberProfile, name?: string) {
  const leadWork = (data.leadWork ?? []).map((a) => {
    const what =
      a.type === "FOLLOW_UP_SCHEDULED" && a.metadata?.rescheduledFrom
        ? "Follow-up moved"
        : a.type === "STAGE_CHANGE" && a.metadata?.from
          ? `Stage ${humanize(a.metadata.from)} → ${humanize(a.metadata.to)}`
          : (ACTIVITY_LABELS[a.type] ?? humanize(a.type));
    return {
      key: `lead-${a.id}`,
      at: a.createdAt as string,
      title: `${what} · ${a.lead?.customerName ?? "Lead"}`,
      note: a.note as string | null,
      href: a.lead ? `/dashboard/leads?lead=${a.lead.id}` : null,
      highlight: CONTACTS.has(a.type),
    };
  });
  const account = (data.activity ?? []).map((a, i) => ({
    key: `audit-${i}`,
    at: a.at as string,
    title: a.actor && a.actor !== name ? `${auditLabel(a.action)} · by ${a.actor}` : auditLabel(a.action),
    note: a.reason as string | null,
    href: a.entityType === "listing" ? `/listings/${a.entityId}` : null,
    highlight: false,
  }));
  return [...leadWork, ...account].sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime());
}
