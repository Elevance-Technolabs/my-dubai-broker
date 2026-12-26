"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState, SectionCard } from "@/components/admin/Cards";
import { DocumentCard } from "@/components/admin/CompanyDocumentCard";
import { FieldLabel, inputClass } from "@/components/admin/Fields";
import { Tabs } from "@/components/admin/Navigation";
import { PagedList } from "@/components/admin/Pagination";
import { StatusPill } from "@/components/admin/Pill";
import { Drawer } from "@/components/admin/Popups";
import { ReviewerSelect } from "@/components/admin/ReviewerSelect";
import { Spinner } from "@/components/admin/Spinner";
import { actionsFor, DECISIONS, type Decision } from "@/data/companyDecisions";
import { CATEGORY_NAMES } from "@/data/filterOptions";
import { type Reviewer, saveCompanyReviewer } from "@/lib/saveCompanyReviewer";
import { cn } from "@/lib/utils/cn";
import { fmtDateTime, humanize } from "@/lib/utils/format";
import { AdminService } from "@/services/admin.service";
import type { AdminCompanyDetail } from "@/types/api/admin";

export type DrawerTab = "overview" | "documents" | "notes" | "history";

export function CompanyDrawer({
  companyId,
  canAssign,
  reviewers,
  onClose,
  onDecision,
  onChanged,
}: {
  companyId: string;
  canAssign: boolean;
  reviewers: Reviewer[];
  onClose: () => void;
  onDecision: (company: AdminCompanyDetail, status: Decision) => void;
  onChanged: () => void;
}) {
  const [company, setCompany] = useState<AdminCompanyDetail | null>(null);
  const [tab, setTab] = useState<DrawerTab>("overview");

  const load = useCallback(async () => {
    const res = await AdminService.getCompanyDetail(companyId);
    if (res.success && res.data) setCompany(res.data);
    else toast.error(res.error || "Failed to load company");
  }, [companyId]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = () => {
    load();
    onChanged();
  };

  const owner = company?.users?.find((u) => u.role === "company_owner");

  return (
    <Drawer
      open
      onClose={onClose}
      title={company?.name ?? "Loading..."}
      subtitle={
        company && (
          <span className="flex items-center gap-2 flex-wrap">
            <StatusPill status={company.status} />
            <span>Reviewer: {company.assignedReviewer?.name ?? "Unassigned"}</span>
            <Link
              href={`/admin/companies/${company.id}`}
              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-luxury-gold hover:underline underline-offset-2"
            >
              Company 360 <ExternalLink size={11} aria-hidden="true" />
            </Link>
          </span>
        )
      }
      footer={
        company && (
          <div className="flex flex-wrap gap-3 justify-end">
            {actionsFor(company.status).map((a) => (
              <ActionButton
                key={a}
                size="md"
                tone={a === "APPROVED" ? "gold" : a === "REJECTED" || a === "SUSPENDED" ? "danger" : "outline"}
                onClick={() => onDecision(company, a)}
              >
                {company.status === "SUSPENDED" && a === "APPROVED" ? "Reactivate" : DECISIONS[a].confirm}
              </ActionButton>
            ))}
          </div>
        )
      }
    >
      {!company ? (
        <Spinner />
      ) : (
        <>
          <Tabs<DrawerTab>
            className="mb-6"
            active={tab}
            onChange={setTab}
            tabs={[
              { key: "overview", label: "Overview" },
              { key: "documents", label: "Documents", count: company.documents?.length ?? 0 },
              { key: "notes", label: "Notes", count: company.reviewNotes?.length ?? 0 },
              { key: "history", label: "History", count: company.statusHistory?.length ?? 0 },
            ]}
          />

          {tab === "overview" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SectionCard title="Company">
                <Field label="Description" value={company.description} />
                <Field label="Address" value={company.address} />
                <Field label="Contact email" value={company.contactEmail} />
                <Field label="Contact phone" value={company.contactPhone} />
                <Field
                  label="Website"
                  value={
                    company.websiteUrl ? (
                      <a
                        href={company.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-gold hover:underline"
                      >
                        {company.websiteUrl}
                      </a>
                    ) : null
                  }
                />
                <Field label="Languages" value={(company.languages ?? []).join(", ")} />
              </SectionCard>
              <SectionCard title="Owner and team">
                <Field label="Owner" value={owner ? `${owner.name} (${owner.email})` : "No owner account"} />
                <Field label="Team members" value={String(company.users?.length ?? 0)} />
                <Field label="Listings" value={String(company._count?.listings ?? 0)} />
                <Field label="Leads" value={String(company._count?.leads ?? 0)} />
                <Field label="Category" value={company.category && CATEGORY_NAMES[company.category]} />
                <Field label="Submitted" value={fmtDateTime(company.onboardingCompletedAt ?? company.createdAt)} />
              </SectionCard>
              <SectionCard title="Assigned reviewer" className="md:col-span-2">
                {canAssign ? (
                  <ReviewerSelect
                    value={company.assignedReviewer?.id}
                    reviewers={reviewers}
                    className="w-full md:w-80"
                    onSave={async (id) => {
                      const ok = await saveCompanyReviewer(company.id, id);
                      if (ok) refresh();
                      return ok;
                    }}
                  />
                ) : (
                  <p className="text-sm text-luxury-black">{company.assignedReviewer?.name ?? "Unassigned"}</p>
                )}
                {company.rejectionReason && (
                  <p className="text-sm text-slate-600 mt-4">
                    <span className="font-bold">Last reason shown to partner: </span>
                    {company.rejectionReason}
                  </p>
                )}
              </SectionCard>
            </div>
          )}

          {tab === "documents" && (
            <div className="space-y-4">
              {(company.documents ?? []).length === 0 && <EmptyState message="No documents were uploaded." />}
              {(company.documents ?? []).map((doc) => (
                <DocumentCard key={doc.id} companyId={company.id} doc={doc} onSaved={refresh} />
              ))}
            </div>
          )}

          {tab === "notes" && <NotesPanel company={company} onSaved={refresh} />}

          {tab === "history" && (
            <div className="space-y-3">
              {(company.statusHistory ?? []).length === 0 && <EmptyState message="No decisions recorded yet." />}
              <PagedList items={company.statusHistory ?? []}>
                {(shown) =>
                  shown.map((h) => (
                    <div key={h.id} className="flex gap-4 p-4 border border-gray-100">
                      <div className="w-2 h-2 rounded-full bg-gold mt-2 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-luxury-black">
                          {h.entityType === "document" ? "Document review: " : ""}
                          {h.fromStatus ? `${humanize(h.fromStatus)} → ` : ""}
                          {humanize(h.toStatus)}
                        </p>
                        {h.reason && <p className="text-sm text-slate-600 mt-0.5">{h.reason}</p>}
                        <p className="text-xs text-slate-500 mt-1">
                          {fmtDateTime(h.createdAt)} · {h.actorName ?? "System"}
                        </p>
                      </div>
                    </div>
                  ))
                }
              </PagedList>
            </div>
          )}
        </>
      )}
    </Drawer>
  );
}

function Field({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="mb-3">
      <p className="text-[10px] uppercase tracking-widest font-medium text-slate-500">{label}</p>
      <div className="text-sm text-slate-800 break-words">{value || <span className="text-slate-400">—</span>}</div>
    </div>
  );
}

function NotesPanel({ company, onSaved }: { company: AdminCompanyDetail; onSaved: () => void }) {
  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(true);
  const [saving, setSaving] = useState(false);
  const notes = company.reviewNotes ?? [];

  const add = async () => {
    if (body.trim().length < 2) {
      toast.error("Write a note of at least 2 characters.");
      return;
    }
    setSaving(true);
    const res = await AdminService.addCompanyNote(company.id, body.trim(), isInternal);
    setSaving(false);
    if (res.success) {
      setBody("");
      toast.success(isInternal ? "Internal note added" : "Comment sent to the partner");
      onSaved();
    } else toast.error(res.error || "Failed to add note");
  };

  return (
    <div className="space-y-6">
      <div className="border border-gray-100 p-6">
        <div className="flex mb-4">
          <ActionButton tone={isInternal ? "dark" : "outline"} onClick={() => setIsInternal(true)}>
            Internal note
          </ActionButton>
          <ActionButton className="-ml-px" tone={!isInternal ? "dark" : "outline"} onClick={() => setIsInternal(false)}>
            Comment to partner
          </ActionButton>
        </div>
        <FieldLabel>
          {isInternal
            ? "Note (only platform staff can see it)"
            : "Comment (the partner sees it and gets a notification)"}
        </FieldLabel>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          className={cn(inputClass(), "resize-none")}
        />
        <div className="flex justify-end mt-4">
          <ActionButton tone="dark" size="md" onClick={add} loading={saving}>
            {isInternal ? "Add note" : "Send comment"}
          </ActionButton>
        </div>
      </div>

      {(["internal", "partner"] as const).map((group) => {
        const list = notes.filter((n) => (group === "internal" ? n.isInternal : !n.isInternal));
        return (
          <div key={group}>
            <h4 className="text-[10px] uppercase tracking-widest font-medium text-gray-500 mb-3">
              {group === "internal" ? "Internal notes (staff only)" : "Comments visible to the partner"}
            </h4>
            {list.length === 0 ? (
              <p className="text-sm text-slate-400">None yet.</p>
            ) : (
              <PagedList items={list}>
                {(shown) => (
                  <div className="space-y-2">
                    {shown.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          "p-4 text-sm border-l-2",
                          n.isInternal ? "bg-gray-50 border-gray-300" : "bg-luxury-gold/5 border-luxury-gold",
                        )}
                      >
                        <p className="text-slate-800 whitespace-pre-wrap">{n.body}</p>
                        <p className="text-xs text-slate-500 mt-2">
                          {n.author?.name ?? "—"} · {fmtDateTime(n.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </PagedList>
            )}
          </div>
        );
      })}
    </div>
  );
}
