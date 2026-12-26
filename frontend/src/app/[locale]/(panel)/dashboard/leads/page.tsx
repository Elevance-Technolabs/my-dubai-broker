"use client";

import { BadgeCheck, CalendarClock, Copy, PanelRightOpen, PhoneCall, UserPlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState } from "@/components/admin/Cards";
import LeadDetailDrawer from "@/components/admin/LeadDetailDrawer";
import { Tabs } from "@/components/admin/Navigation";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { ReasonModal } from "@/components/admin/ReasonModal";
import { Spinner } from "@/components/admin/Spinner";
import ReportDealModal from "@/components/deals/ReportDealModal";
import AssignLeadModal from "@/components/leads/AssignLeadModal";
import LeadAssignee from "@/components/leads/LeadAssignee";
import LogContactModal from "@/components/leads/LogContactModal";
import { SelectBox } from "@/components/ui/SelectBox";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { usePagination } from "@/lib/usePagination";
import { cn } from "@/lib/utils/cn";
import { fmtGst, fmtMinutes } from "@/lib/utils/format";
import { DEAL_STATUS_LABELS, type DealClaim, DealService } from "@/services/deal.service";
import { type ContactType, type Lead, LeadService } from "@/services/lead.service";
import type { LeadDetail } from "@/types/api/lead";
import { COMPANY_MANAGEMENT_ROLES } from "@/types/enums";

const DEAL_TONE: Record<string, string> = {
  SUBMITTED: "bg-amber-50 text-amber-700 border-amber-100",
  MORE_INFO_REQUIRED: "bg-orange-50 text-orange-700 border-orange-100",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-100",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-100",
};

const minutesBetween = (a: string, b: string) =>
  Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000));

const STAGES = ["NEW", "CONTACTED", "QUALIFIED", "APPOINTMENT", "NEGOTIATION", "WON", "LOST"] as const;

const STAGE_LABELS: Record<string, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  APPOINTMENT: "Appointment",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};

const STAGE_TONE: Record<string, string> = {
  NEW: "bg-amber-50 text-amber-700 border-amber-100",
  CONTACTED: "bg-blue-50 text-blue-700 border-blue-100",
  QUALIFIED: "bg-indigo-50 text-indigo-700 border-indigo-100",
  APPOINTMENT: "bg-purple-50 text-purple-700 border-purple-100",
  NEGOTIATION: "bg-orange-50 text-orange-700 border-orange-100",
  WON: "bg-emerald-50 text-emerald-700 border-emerald-100",
  LOST: "bg-rose-50 text-rose-700 border-rose-100",
};

// Suspense: the page reads ?lead= (notification links) from the URL.
export default function LeadsPage() {
  return (
    <Suspense>
      <LeadsView />
    </Suspense>
  );
}

function LeadsView() {
  // Opened from a notification (?lead=...): that lead is highlighted.
  const focusLeadId = useSearchParams().get("lead");
  const { user, role: userRole } = useCurrentUser();
  const canSeeAllCompanyLeads = !!userRole && COMPANY_MANAGEMENT_ROLES.includes(userRole);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const paging = usePagination();
  const { page, pageSize, setPage } = paging;
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<string>("ALL");
  // Leads whose stage is being saved, so their dropdown shows a loader.
  const [savingStage, setSavingStage] = useState<Record<string, boolean>>({});
  // Closed-deal claims by lead.
  const [claims, setClaims] = useState<Record<string, DealClaim>>({});
  // Dialogs: assign, log a contact (also asked when moving an unanswered lead to Contacted), lost reason, deal report.
  const [contactFor, setContactFor] = useState<{ lead: Lead; toStage?: string } | null>(null);
  const [assignFor, setAssignFor] = useState<Lead | null>(null);
  const [lostFor, setLostFor] = useState<Lead | null>(null);
  const [dealFor, setDealFor] = useState<Lead | null>(null);
  // Lead details (history, follow-ups); a notification link opens it straight away.
  const [detailsId, setDetailsId] = useState<string | null>(focusLeadId);
  useEffect(() => {
    if (focusLeadId) setDetailsId(focusLeadId);
  }, [focusLeadId]);

  // Only the answer to the newest request is shown, however fast the pages are clicked.
  const latestRequest = useRef(0);
  const fetchLeads = async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    setIsLoading(true);
    const load = canSeeAllCompanyLeads ? LeadService.getCompanyLeads : LeadService.getMyLeads;
    const response = await load({ stage: filter === "ALL" ? undefined : filter, page, limit: pageSize });
    if (request !== latestRequest.current) return;
    if (response.success && response.data) {
      setLeads(response.data.leads);
      setTotal(response.data.pagination.total);
    } else {
      toast.error(response.error || "Failed to load leads");
    }
    setIsLoading(false);
  };

  // Deal claims change rarely; loaded once per visit.
  useEffect(() => {
    DealService.listMine().then((res) => {
      if (res.success && res.data) setClaims(Object.fromEntries(res.data.map((c) => [c.leadId, c])));
    });
  }, []);

  useEffect(() => {
    if (!focusLeadId || isLoading) return;
    document.getElementById(`lead-${focusLeadId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focusLeadId, isLoading]);

  const replaceLead = useCallback(
    (id: string, patch: Partial<Lead>) => setLeads((list) => list.map((l) => (l.id === id ? { ...l, ...patch } : l))),
    [],
  );

  /** Changes made in the details panel (follow-ups) show on the card too. */
  const onDetailsChanged = useCallback(
    (fresh: LeadDetail) =>
      replaceLead(fresh.id, {
        stage: fresh.stage,
        firstRespondedAt: fresh.firstRespondedAt,
        lastActivityAt: fresh.lastActivityAt,
        nextFollowUpAt: fresh.nextFollowUpAt,
      }),
    [replaceLead],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload only when the filter, the page or the role changes
  useEffect(() => {
    fetchLeads();
  }, [filter, page, pageSize, canSeeAllCompanyLeads]);

  const handleStageChange = async (
    id: string,
    stage: string,
    extra?: { note?: string; contact?: { type: ContactType; note?: string } },
  ): Promise<boolean> => {
    const previous = leads.find((l) => l.id === id);
    if (!previous || (previous.stage === stage && !extra?.contact)) return false;
    // Moving an unanswered lead to Contacted needs the contact it is based on.
    if (stage === "CONTACTED" && !previous.firstRespondedAt && !extra?.contact) {
      setContactFor({ lead: previous, toStage: stage });
      return false;
    }
    if (stage === "LOST" && !extra?.note) {
      setLostFor(previous);
      return false;
    }
    setSavingStage((s) => ({ ...s, [id]: true }));
    // Show the new stage straight away; put it back if saving fails.
    setLeads((list) => list.map((l) => (l.id === id ? { ...l, stage } : l)));
    const response = await LeadService.updateStage(id, stage, extra?.note, extra?.contact);
    setSavingStage((s) => ({ ...s, [id]: false }));
    if (response.success) {
      const saved = response.data as Lead | undefined;
      if (saved) replaceLead(id, { stage: saved.stage, firstRespondedAt: saved.firstRespondedAt });
      toast.success(`Stage updated to ${STAGE_LABELS[stage] ?? stage}`);
      // When a filter is on, a lead that no longer matches leaves the list.
      if (filter !== "ALL" && stage !== filter) fetchLeads();
      return true;
    }
    replaceLead(id, { stage: previous.stage });
    toast.error(response.error || "Failed to update stage");
    return false;
  };

  const assignLead = async (assigneeId: string) => {
    if (!assignFor) return false;
    const res = await LeadService.assign(assignFor.id, assigneeId);
    if (!res.success || !res.data) {
      toast.error(res.error || "Could not assign the lead");
      return false;
    }
    const { assignedTo } = res.data;
    replaceLead(assignFor.id, { assignedTo });
    toast.success(`Lead assigned to ${assignedTo?.name}`);
    return true;
  };

  /** Saves a logged contact; with a pending stage change, both together. */
  const saveContact = async (type: ContactType, note: string) => {
    if (!contactFor) return false;
    const { lead, toStage } = contactFor;
    if (toStage) return handleStageChange(lead.id, toStage, { contact: { type, note: note || undefined } });
    const res = await LeadService.addActivity(lead.id, type, note || undefined);
    if (!res.success) {
      toast.error(res.error || "Could not save the contact");
      return false;
    }
    const now = new Date().toISOString();
    replaceLead(lead.id, {
      firstRespondedAt: lead.firstRespondedAt ?? now,
      stage: lead.stage === "NEW" ? "CONTACTED" : lead.stage,
      lastActivityAt: now,
    });
    toast.success("Contact saved");
    return true;
  };

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title="Leads"
        subtitle={canSeeAllCompanyLeads ? "Enquiries across your team." : "Enquiries assigned to you."}
      />
      <Tabs
        className="mb-6"
        active={filter}
        onChange={(stage) => {
          setFilter(stage);
          setPage(1);
        }}
        tabs={["ALL", ...STAGES].map((stage) => ({ key: stage, label: STAGE_LABELS[stage] ?? "All" }))}
      />

      {isLoading && leads.length === 0 ? (
        <Spinner />
      ) : leads.length === 0 ? (
        <EmptyState message={filter === "ALL" ? "No leads yet." : "No leads in this stage."} />
      ) : (
        <div className={cn("bg-white border border-gray-100 divide-y divide-gray-100", isLoading && "opacity-60")}>
          {leads.map((lead) => (
            <div
              key={lead.id}
              id={`lead-${lead.id}`}
              className={cn("px-6 py-5", focusLeadId === lead.id ? "bg-luxury-gold/5" : "")}
            >
              <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-luxury-black">{lead.customerName}</p>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border",
                        STAGE_TONE[lead.stage],
                      )}
                    >
                      {STAGE_LABELS[lead.stage] ?? lead.stage}
                    </span>
                    {lead.isDuplicate && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 border border-slate-200 flex items-center gap-1">
                        <Copy size={9} /> Possible duplicate
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1 truncate">
                    {lead.listing.title} &middot; {lead.listing.publicRef}
                  </p>
                  {lead.message && <p className="text-xs text-gray-500 mt-2 line-clamp-2 max-w-xl">{lead.message}</p>}
                  <div className="flex items-center gap-4 mt-3 text-[11px] text-gray-400">
                    {lead.customerPhone && <span>{lead.customerPhone}</span>}
                    {lead.customerEmail && <span>{lead.customerEmail}</span>}
                  </div>
                  <div className="flex items-center gap-3 mt-3 text-[11px] flex-wrap">
                    {canSeeAllCompanyLeads && <LeadAssignee assignee={lead.assignedTo} viewerId={user?.id} />}
                    {lead.firstRespondedAt ? (
                      <span className="text-emerald-700">
                        First response {fmtMinutes(minutesBetween(lead.createdAt, lead.firstRespondedAt))}
                      </span>
                    ) : (
                      !["WON", "LOST"].includes(lead.stage) && <span className="text-amber-700">Not answered yet</span>
                    )}
                    {lead.nextFollowUpAt && !["WON", "LOST"].includes(lead.stage) && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1",
                          new Date(lead.nextFollowUpAt).getTime() < Date.now()
                            ? "text-rose-600 font-medium"
                            : "text-gray-500",
                        )}
                      >
                        <CalendarClock size={11} aria-hidden="true" />
                        {new Date(lead.nextFollowUpAt).getTime() < Date.now() ? "Follow-up overdue" : "Next follow-up"}{" "}
                        {fmtGst(lead.nextFollowUpAt)}
                      </span>
                    )}
                    {claims[lead.id] && (
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border inline-flex items-center gap-1",
                          DEAL_TONE[claims[lead.id].status],
                        )}
                      >
                        <BadgeCheck size={10} aria-hidden="true" /> Deal: {DEAL_STATUS_LABELS[claims[lead.id].status]}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 flex-wrap">
                  <ActionButton onClick={() => setDetailsId(lead.id)}>
                    <PanelRightOpen size={12} aria-hidden="true" /> Details
                  </ActionButton>
                  {canSeeAllCompanyLeads && !["WON", "LOST"].includes(lead.stage) && (
                    <ActionButton tone={lead.assignedTo ? "outline" : "gold"} onClick={() => setAssignFor(lead)}>
                      <UserPlus size={12} aria-hidden="true" /> Assign
                    </ActionButton>
                  )}
                  <ActionButton onClick={() => setContactFor({ lead })}>
                    <PhoneCall size={12} aria-hidden="true" /> Log contact
                  </ActionButton>
                  {!lead.isDuplicate &&
                    (!claims[lead.id] ? (
                      <ActionButton onClick={() => setDealFor(lead)}>Report closed deal</ActionButton>
                    ) : claims[lead.id].status === "MORE_INFO_REQUIRED" ? (
                      <ActionButton tone="gold" onClick={() => setDealFor(lead)}>
                        Update deal
                      </ActionButton>
                    ) : null)}
                  <SelectBox
                    value={lead.stage}
                    saving={savingStage[lead.id]}
                    aria-label={`Stage for ${lead.customerName}`}
                    onChange={(e) => handleStageChange(lead.id, e.target.value)}
                    className="h-9 text-[10px] uppercase tracking-widest border border-gray-200 bg-white focus:outline-none focus:border-luxury-gold transition-colors disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {STAGE_LABELS[s]}
                      </option>
                    ))}
                  </SelectBox>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination paging={paging} total={total} />

      <LeadDetailDrawer
        leadId={detailsId}
        audience="company"
        onClose={() => setDetailsId(null)}
        onChanged={onDetailsChanged}
      />

      <AssignLeadModal lead={assignFor} onClose={() => setAssignFor(null)} onSubmit={assignLead} />

      <LogContactModal
        open={!!contactFor}
        customerName={contactFor?.lead.customerName}
        title={contactFor?.toStage ? "Mark as contacted" : "Log contact"}
        confirmLabel={contactFor?.toStage ? "Save and mark contacted" : "Save contact"}
        onClose={() => setContactFor(null)}
        onSubmit={saveContact}
      />

      <ReasonModal
        open={!!lostFor}
        title="Mark lead as lost"
        description="Why was this enquiry lost? This is kept in the lead history."
        reasonLabel="Reason"
        confirmLabel="Mark as lost"
        tone="danger"
        onClose={() => setLostFor(null)}
        onConfirm={async (reason) => (lostFor ? handleStageChange(lostFor.id, "LOST", { note: reason }) : false)}
      />

      {dealFor && (
        <ReportDealModal
          open
          leadId={dealFor.id}
          customerName={dealFor.customerName}
          listingTitle={dealFor.listing.title}
          existing={claims[dealFor.id] ?? null}
          onClose={() => setDealFor(null)}
          onSaved={(claim) => setClaims((c) => ({ ...c, [claim.leadId]: claim }))}
        />
      )}
    </div>
  );
}
