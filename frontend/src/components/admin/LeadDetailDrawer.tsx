"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState, SectionCard } from "@/components/admin/Cards";
import { PagedList } from "@/components/admin/Pagination";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { Drawer, Modal } from "@/components/admin/Popups";
import { Spinner } from "@/components/admin/Spinner";
import FollowUpModal, { type FollowUpMode } from "@/components/leads/FollowUpModal";
import { fmtGst, fmtMinutes, fmtMoney, humanize } from "@/lib/utils/format";
import { DEAL_STATUS_LABELS, DEAL_TYPE_LABELS } from "@/services/deal.service";
import { LeadService } from "@/services/lead.service";
import type { FollowUp, LeadDetail } from "@/types/api/lead";

/** Plain names for lead history entries (shared with the team member profile). */
export const ACTIVITY_LABELS: Record<string, string> = {
  CALL: "Call",
  WHATSAPP: "WhatsApp",
  EMAIL: "Email",
  MEETING: "Meeting",
  NOTE: "Note",
  STAGE_CHANGE: "Stage changed",
  ASSIGNMENT: "Assigned",
  FOLLOW_UP_SCHEDULED: "Follow-up planned",
  FOLLOW_UP_COMPLETED: "Follow-up done",
};
const CLOSED = new Set(["WON", "LOST"]);
const CONTACTS = new Set(["CALL", "WHATSAPP", "EMAIL", "MEETING"]);

const minutesBetween = (a: string, b: string | number) =>
  Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000));

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-2 border-b border-gray-50 last:border-0 text-sm">
      <span className="text-[10px] uppercase tracking-widest text-gray-500 pt-0.5 shrink-0">{label}</span>
      <span className="text-right text-luxury-black min-w-0 break-words">{children}</span>
    </div>
  );
}

/**
 * One enquiry in full: source, listing, agent, response times, follow-ups,
 * every logged contact and the deal reported for it.
 *
 * - `admin` (Super Admin / reviewer): read-only oversight, links into the admin area.
 * - `company` (the company's own team): the same history, plus planning and
 *   closing follow-ups. `onChanged` passes the refreshed lead back to the list.
 */
type OpenFollowUp = { mode: "plan"; item?: undefined } | { mode: Exclude<FollowUpMode, "plan">; item: FollowUp };

/** Follow-ups still to do come first, so they are never on a later page than finished ones. */
const openFirst = (followUps: LeadDetail["followUps"]) =>
  [...followUps].sort((a, b) => Number(!!a.completedAt || a.cancelled) - Number(!!b.completedAt || b.cancelled));

export default function LeadDetailDrawer({
  leadId,
  onClose,
  audience = "admin",
  onChanged,
}: {
  leadId: string | null;
  onClose: () => void;
  audience?: "admin" | "company";
  onChanged?: (lead: LeadDetail) => void;
}) {
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [loading, setLoading] = useState(false);
  // Follow-up dialogs: plan a new one, or move / close an existing one.
  const [followUp, setFollowUp] = useState<OpenFollowUp | null>(null);
  const [cancelling, setCancelling] = useState<FollowUp | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const isCompany = audience === "company";

  // biome-ignore lint/correctness/useExhaustiveDependencies: loads when another enquiry is opened
  useEffect(() => {
    if (!leadId) return;
    let cancelled = false;
    setLead(null);
    setLoading(true);
    LeadService.getById(leadId).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setLead(res.data);
      else {
        toast.error(res.error || "Could not open this enquiry");
        onClose();
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [leadId]);

  /** Reloads the enquiry after a change, and tells the list. */
  const refresh = useCallback(async () => {
    if (!leadId) return;
    const res = await LeadService.getById(leadId);
    if (res.success && res.data) {
      setLead(res.data);
      onChanged?.(res.data);
    }
  }, [leadId, onChanged]);

  const saveFollowUp = async ({ scheduledAt, note }: { scheduledAt?: string; note?: string }) => {
    if (!lead || !followUp) return false;
    if (followUp.mode === "plan" && !scheduledAt) return false;
    const res =
      followUp.mode === "plan"
        ? await LeadService.scheduleFollowUp(lead.id, scheduledAt ?? "", note)
        : await LeadService.updateFollowUp(lead.id, followUp.item.id, {
            action: followUp.mode === "complete" ? "complete" : "reschedule",
            scheduledAt,
            note,
          });
    if (!res.success) {
      toast.error(res.error || "Could not save the follow-up");
      return false;
    }
    toast.success(
      followUp.mode === "plan"
        ? "Follow-up planned"
        : followUp.mode === "complete"
          ? "Follow-up marked as done"
          : "Follow-up moved",
    );
    await refresh();
    return true;
  };

  const cancelFollowUp = async () => {
    if (!lead || !cancelling) return;
    setCancelBusy(true);
    const res = await LeadService.updateFollowUp(lead.id, cancelling.id, { action: "cancel" });
    setCancelBusy(false);
    if (!res.success) {
      toast.error(res.error || "Could not cancel the follow-up");
      return;
    }
    toast.success("Follow-up cancelled");
    setCancelling(null);
    await refresh();
  };

  const now = Date.now();
  const sla = lead?.company?.leadSlaMinutes ?? 60;
  const open = lead && !["WON", "LOST"].includes(lead.stage);
  const waiting = lead ? minutesBetween(lead.createdAt, now) : 0;
  const price =
    lead?.listing &&
    (lead.listing.salePrice ??
      lead.listing.annualRent ??
      lead.listing.monthlyRent ??
      lead.listing.dailyRate ??
      lead.listing.charterRate);
  const contacts = (lead?.activities ?? []).filter((a) => CONTACTS.has(a.type));
  const canPlan = isCompany && lead && !CLOSED.has(lead.stage);
  // Outcome written when each follow-up was marked done (kept on its history entry).
  const outcomes = new Map<string, string>();
  for (const { type, metadata, note } of lead?.activities ?? []) {
    if (type === "FOLLOW_UP_COMPLETED" && metadata?.followUpId && note) outcomes.set(metadata.followUpId, note);
  }

  return (
    <Drawer
      open={!!leadId}
      onClose={onClose}
      title={lead?.customerName ?? "Enquiry"}
      subtitle={
        lead ? (
          <span className="flex flex-wrap items-center gap-2">
            <span>Enquiry #{lead.id.slice(-8).toUpperCase()}</span>
            <span>·</span>
            <span>{fmtGst(lead.createdAt)}</span>
            <StatusPill status={lead.stage} />
            {lead.isDuplicate && <Pill tone="amber">Repeat enquiry</Pill>}
          </span>
        ) : null
      }
    >
      {loading || !lead ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SectionCard title="Enquiry">
              <Row label="Source">{lead.sourceForm ?? lead.utmSource ?? "My Dubai Broker website"}</Row>
              <Row label="Customer">{lead.customerName}</Row>
              <Row label="Email">{lead.customerEmail ?? "—"}</Row>
              <Row label="Phone">{lead.customerPhone ?? "—"}</Row>
              <Row label="Prefers">{lead.preferredContact ? humanize(lead.preferredContact) : "—"}</Row>
              {lead.message && <p className="mt-3 text-sm text-gray-600 whitespace-pre-wrap">{lead.message}</p>}
            </SectionCard>

            <SectionCard title="Listing and team">
              <Row label="Listing">
                <Link
                  href={isCompany ? `/listings/${lead.listing.id}` : `/admin/listings?listing=${lead.listing.id}`}
                  className="hover:text-luxury-gold underline underline-offset-2"
                >
                  {lead.listing.title}
                </Link>
                <span className="block text-xs text-gray-400">
                  {lead.listing.publicRef}
                  {price != null ? ` · ${fmtMoney(Number(price), lead.listing.currency)}` : ""}
                  {lead.listing.publicationStatus !== "LIVE" ? ` · ${humanize(lead.listing.publicationStatus)}` : ""}
                </span>
              </Row>
              {!isCompany && (
                <Row label="Company">
                  <Link
                    href={`/admin/companies/${lead.company.id}`}
                    className="hover:text-luxury-gold underline underline-offset-2"
                  >
                    {lead.company.name}
                  </Link>
                </Row>
              )}
              <Row label="Assigned to">{lead.assignedTo?.name ?? <Pill tone="amber">Unassigned</Pill>}</Row>
            </SectionCard>
          </div>

          <SectionCard title="Response">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-500 mb-1">First response</p>
                {lead.firstRespondedAt ? (
                  <p
                    className={
                      minutesBetween(lead.createdAt, lead.firstRespondedAt) <= sla
                        ? "text-emerald-700"
                        : "text-amber-700"
                    }
                  >
                    {fmtMinutes(minutesBetween(lead.createdAt, lead.firstRespondedAt))}
                  </p>
                ) : open && waiting > sla ? (
                  <p className="text-rose-600 font-medium">Overdue by {fmtMinutes(waiting - sla)}</p>
                ) : (
                  <p className="text-gray-500">{open ? "Waiting" : "—"}</p>
                )}
                <p className="text-xs text-gray-400 mt-0.5">Company window {fmtMinutes(sla)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-500 mb-1">Contacts logged</p>
                <p>{contacts.length}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-500 mb-1">Last interaction</p>
                <p className="text-sm">{fmtGst(lead.lastActivityAt)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-500 mb-1">Next follow-up</p>
                <p
                  className={
                    lead.nextFollowUpAt && open && new Date(lead.nextFollowUpAt).getTime() < now
                      ? "text-rose-600 text-sm"
                      : "text-sm"
                  }
                >
                  {fmtGst(lead.nextFollowUpAt)}
                </p>
              </div>
            </div>
          </SectionCard>

          {(isCompany || lead.followUps?.length > 0) && (
            <SectionCard
              title="Follow-ups"
              actions={
                canPlan ? (
                  <ActionButton onClick={() => setFollowUp({ mode: "plan" })}>Plan follow-up</ActionButton>
                ) : undefined
              }
            >
              {lead.followUps?.length ? (
                <PagedList key={lead.id} items={openFirst(lead.followUps)}>
                  {(shown) => (
                    <ul className="divide-y divide-gray-50">
                      {shown.map((f) => {
                        const pending = !f.completedAt && !f.cancelled;
                        const overdue = pending && new Date(f.scheduledAt).getTime() < now;
                        return (
                          <li
                            key={f.id}
                            className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-sm"
                          >
                            <div className="min-w-0">
                              <p className={f.cancelled ? "line-through text-gray-400" : ""}>{fmtGst(f.scheduledAt)}</p>
                              {f.note && (
                                <p className="text-xs text-gray-500 mt-0.5 whitespace-pre-wrap break-words">{f.note}</p>
                              )}
                              {outcomes.get(f.id) && (
                                <p className="text-xs text-emerald-700 mt-0.5 whitespace-pre-wrap break-words">
                                  Outcome: {outcomes.get(f.id)}
                                </p>
                              )}
                              <p className="text-xs text-gray-400 mt-0.5">
                                Planned by {f.createdBy?.name ?? "—"}
                                {f.completedAt ? ` · done ${fmtGst(f.completedAt)}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                              {f.completedAt ? (
                                <Pill tone="green">Done</Pill>
                              ) : f.cancelled ? (
                                <Pill>Cancelled</Pill>
                              ) : overdue ? (
                                <Pill tone="red">Overdue</Pill>
                              ) : (
                                <Pill tone="blue">Planned</Pill>
                              )}
                              {isCompany && pending && (
                                <>
                                  <ActionButton onClick={() => setFollowUp({ mode: "complete", item: f })}>
                                    Done
                                  </ActionButton>
                                  {canPlan && (
                                    <ActionButton onClick={() => setFollowUp({ mode: "reschedule", item: f })}>
                                      Move
                                    </ActionButton>
                                  )}
                                  <ActionButton tone="danger" onClick={() => setCancelling(f)}>
                                    Cancel
                                  </ActionButton>
                                </>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </PagedList>
              ) : (
                <EmptyState
                  message={
                    canPlan
                      ? "No follow-up planned. Plan one so the call back is not missed."
                      : "No follow-ups were planned."
                  }
                />
              )}
            </SectionCard>
          )}

          {lead.dealClaims?.length > 0 && (
            <SectionCard title="Reported deal">
              {lead.dealClaims.map((d) => (
                <Row key={d.id} label={DEAL_TYPE_LABELS[d.dealType as keyof typeof DEAL_TYPE_LABELS] ?? d.dealType}>
                  {isCompany ? (
                    fmtMoney(Number(d.value), d.currency)
                  ) : (
                    <Link
                      href={`/admin/deals?deal=${d.id}`}
                      className="hover:text-luxury-gold underline underline-offset-2"
                    >
                      {fmtMoney(Number(d.value), d.currency)}
                    </Link>
                  )}{" "}
                  <Pill tone={d.status === "APPROVED" ? "green" : d.status === "REJECTED" ? "red" : "amber"}>
                    {DEAL_STATUS_LABELS[d.status as keyof typeof DEAL_STATUS_LABELS] ?? d.status}
                  </Pill>
                </Row>
              ))}
            </SectionCard>
          )}

          <SectionCard title="Activity">
            {lead.activities?.length ? (
              <PagedList key={lead.id} items={lead.activities}>
                {(shown) => (
                  <ol className="relative border-l border-gray-100 ml-2">
                    {shown.map((a) => (
                      <li key={a.id} className="ml-5 pb-5 last:pb-0">
                        <span
                          className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ${CONTACTS.has(a.type) ? "bg-luxury-gold" : "bg-gray-300"}`}
                          aria-hidden="true"
                        />
                        <p className="text-sm text-luxury-black">
                          {a.type === "FOLLOW_UP_SCHEDULED" && a.metadata?.rescheduledFrom
                            ? "Follow-up moved"
                            : (ACTIVITY_LABELS[a.type] ?? humanize(a.type))}
                          {a.type === "STAGE_CHANGE" && a.metadata?.from ? (
                            <span className="text-gray-500">
                              {" "}
                              · {humanize(a.metadata.from)} → {humanize(a.metadata.to)}
                            </span>
                          ) : null}
                          {a.type === "FOLLOW_UP_SCHEDULED" && a.metadata?.scheduledAt ? (
                            <span className="text-gray-500"> · for {fmtGst(a.metadata.scheduledAt)}</span>
                          ) : null}
                        </p>
                        {a.note && <p className="text-sm text-gray-600 mt-0.5 whitespace-pre-wrap">{a.note}</p>}
                        <p className="text-xs text-gray-400 mt-0.5">
                          {a.actor?.name ?? "—"} · {fmtGst(a.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </PagedList>
            ) : (
              <EmptyState message="Nothing has been logged for this enquiry yet." />
            )}
          </SectionCard>
        </div>
      )}

      {isCompany && (
        <>
          <FollowUpModal
            open={!!followUp}
            mode={followUp?.mode ?? "plan"}
            customerName={lead?.customerName}
            current={followUp?.item?.scheduledAt}
            onClose={() => setFollowUp(null)}
            onSubmit={saveFollowUp}
          />
          <Modal
            open={!!cancelling}
            onClose={cancelBusy ? () => {} : () => setCancelling(null)}
            title="Cancel follow-up"
            description={
              cancelling ? (
                <>
                  The follow-up planned for {fmtGst(cancelling.scheduledAt)} will no longer be due. It stays in the list
                  as cancelled.
                </>
              ) : null
            }
            footer={
              <>
                <ActionButton size="md" onClick={() => setCancelling(null)} disabled={cancelBusy}>
                  Keep it
                </ActionButton>
                <ActionButton size="md" tone="dangerSolid" onClick={cancelFollowUp} loading={cancelBusy}>
                  Cancel follow-up
                </ActionButton>
              </>
            }
          />
        </>
      )}
    </Drawer>
  );
}
