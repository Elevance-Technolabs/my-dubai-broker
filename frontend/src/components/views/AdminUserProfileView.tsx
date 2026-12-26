"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState, SectionCard, StatGrid, StatTile } from "@/components/admin/Cards";
import { BackLink } from "@/components/admin/PageHeader";
import { PagedList } from "@/components/admin/Pagination";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { Spinner } from "@/components/admin/Spinner";
import { auditChanges, auditLabel, auditSeverity } from "@/lib/auditLabels";
import { fmtDate, fmtGst, fmtMinutes, fmtMoney, fmtPercent, humanize } from "@/lib/utils/format";
import { AdminService } from "@/services/admin.service";
import { DEAL_TYPE_LABELS } from "@/services/deal.service";
import type { UserProfile } from "@/types/api/company";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-2 border-b border-gray-50 last:border-0 text-sm">
      <span className="text-[10px] uppercase tracking-widest text-gray-500 pt-0.5 shrink-0">{label}</span>
      <span className="text-right text-luxury-black min-w-0 break-words">{children}</span>
    </div>
  );
}

const STAFF = new Set(["super_admin", "platform_reviewer"]);

/** One person: company, role, listings, enquiry workload, response performance and account activity. */
export default function AdminUserProfileView({ id }: { id: string }) {
  const [data, setData] = useState<UserProfile | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AdminService.getUserProfile(id).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setData(res.data);
      else {
        toast.error(res.error || "Could not open this user");
        setFailed(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (failed) {
    return (
      <div className="animate-fade-in-up">
        <BackLink href="/admin/users" label="Users and roles" />
        <EmptyState message="This user could not be opened." />
      </div>
    );
  }
  if (!data) return <Spinner />;

  const u = data.user;
  const staff = STAFF.has(u.role);

  return (
    <div className="animate-fade-in-up">
      <BackLink href="/admin/users" label="Users and roles" />
      <div className="mb-8">
        <h1 className="text-4xl font-serif text-luxury-black mb-2">{u.name}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-gray-400">
          <Pill>{humanize(u.role)}</Pill>
          {u.banned ? <Pill tone="red">Deactivated</Pill> : <Pill tone="green">Active</Pill>}
          <span>{u.email}</span>
        </div>
      </div>

      <StatGrid className="mb-6">
        {staff ? (
          <StatTile label="Review decisions" value={data.reviewsDone} />
        ) : (
          <>
            <StatTile label="Listings (live)" value={`${data.listings.total} (${data.listings.live})`} />
            <StatTile label="Enquiries (90 days)" value={data.leads.total} hint={`${data.leads.open} open`} />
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
          </>
        )}
      </StatGrid>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <SectionCard title="Account">
          <Row label="Company">
            {u.company ? (
              <Link
                href={`/admin/companies/${u.company.id}`}
                className="underline underline-offset-2 hover:text-luxury-gold"
              >
                {u.company.name}
              </Link>
            ) : (
              "Platform staff"
            )}
          </Row>
          {u.company && <Row label="Category">{humanize(u.company.category)}</Row>}
          <Row label="Role">{humanize(u.role)}</Row>
          <Row label="Phone">{u.phone ?? "—"}</Row>
          {u.brn && <Row label="BRN">{u.brn}</Row>}
          <Row label="Joined">{fmtDate(u.createdAt)}</Row>
          <Row label="Last active">{fmtGst(data.lastActiveAt)}</Row>
          {u.banned && u.banReason && <Row label="Deactivated because">{u.banReason}</Row>}
        </SectionCard>
        {!staff && (
          <SectionCard title="Verified MDB deals">
            {data.deals.length ? (
              data.deals.map((d) => (
                <Row
                  key={`${d.dealType}-${d.currency}`}
                  label={DEAL_TYPE_LABELS[d.dealType as keyof typeof DEAL_TYPE_LABELS]}
                >
                  {d.count} · {fmtMoney(d.value, d.currency)}
                </Row>
              ))
            ) : (
              <EmptyState message="No verified deals yet." />
            )}
          </SectionCard>
        )}
      </div>

      {!staff && (
        <SectionCard title="Listings" className="mb-6">
          {data.listings.rows.length ? (
            <PagedList items={data.listings.rows}>
              {(shown) => (
                <ul className="divide-y divide-gray-50">
                  {shown.map((l) => (
                    <li key={l.id}>
                      <Link
                        href={`/admin/listings?listing=${l.id}`}
                        className="flex items-center gap-4 py-2 text-sm hover:text-luxury-gold"
                      >
                        <span className="flex-1 truncate">{l.title}</span>
                        <span className="text-xs text-gray-400">{l.publicRef}</span>
                        <StatusPill status={l.deletedAt ? "DELETED" : l.approvalStatus} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </PagedList>
          ) : (
            <EmptyState message="No listings." />
          )}
          {data.leads.total > 0 && (
            <Link
              href={`/admin/leads?assignedToId=${u.id}`}
              className="inline-block mt-4 text-[10px] uppercase tracking-widest text-gray-500 hover:text-luxury-gold"
            >
              Their enquiries in Leads →
            </Link>
          )}
        </SectionCard>
      )}

      <SectionCard title="Account activity">
        {data.activity.length ? (
          <PagedList items={data.activity}>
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
                      <p className="text-sm text-luxury-black">{auditLabel(e.action)}</p>
                      {changes.length > 0 && (
                        <p className="text-xs text-gray-500 mt-0.5">
                          {changes.map((c) => `${c.label}: ${c.from} → ${c.to}`).join(" · ")}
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
        ) : (
          <EmptyState message="No recorded activity yet." />
        )}
      </SectionCard>
    </div>
  );
}
