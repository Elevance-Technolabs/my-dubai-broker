"use client";

import { ExternalLink } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { AgentContactCard } from "@/components/admin/AgentContactCard";
import { SectionCard } from "@/components/admin/Cards";
import { DetailRow } from "@/components/admin/DetailRow";
import { StatusPill } from "@/components/admin/Pill";
import { Drawer } from "@/components/admin/Popups";
import { Spinner } from "@/components/admin/Spinner";
import { ListingPermitPanel } from "@/components/forms/listing/ListingPermit";
import ListingInsightsTabs from "@/components/listing-insights/ListingInsightsTabs";
import { canDecide, type ListingDecision } from "@/data/listingDecisions";
import { fmtDate, fmtMoney } from "@/lib/utils/format";
import { listingService } from "@/services/listing.service";
import type { AdminListingRow } from "@/types/api/admin";
import type { ListingRecord } from "@/types/listingRecord";

export function ListingDrawer({
  row,
  onClose,
  onDecision,
  onChangesDecision,
  onPermitChanged,
  reviewerSelect,
}: {
  row: AdminListingRow;
  onClose: () => void;
  onDecision: (status: ListingDecision) => void;
  onChangesDecision: (kind: "approve" | "reject") => void;
  /** A permit renewal was approved or rejected. */
  onPermitChanged: () => void;
  reviewerSelect: React.ReactNode;
}) {
  const [listing, setListing] = useState<ListingRecord | null>(null);
  useEffect(() => {
    listingService.getListingById(row.id).then((res) => {
      if (res.success && res.data) setListing(res.data);
      else toast.error(res.error || "Failed to load listing");
    });
  }, [row.id]);

  const details = listing?.details ?? {};
  const overview = !listing ? (
    <Spinner />
  ) : (
    <div className="space-y-4">
      {listing.deleted && (
        <div className="p-4 bg-rose-50/60 border-l-2 border-rose-500 text-sm text-luxury-black">
          <span className="font-medium">Deleted by the company</span>
          {` on ${fmtDate(listing.deleted.at)}`}
          {listing.deleted.byName ? ` by ${listing.deleted.byName}` : ""}. It is no longer on the website and is kept as
          history.
        </div>
      )}
      {!listing.deleted && listing.pendingChanges && (
        <SectionCard title="Changes waiting for review">
          <p className="text-sm text-gray-500 mb-4">
            Submitted {fmtDate(listing.pendingChanges.at)}. The version below is live until you approve these changes.
          </p>
          {listing.pendingChanges.changes.length === 0 ? (
            <p className="text-sm text-gray-500">No field differs from the live version.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-widest text-gray-500 border-b border-gray-100">
                  <th className="text-left font-medium py-2 pr-4">Field</th>
                  <th className="text-left font-medium py-2 pr-4">Live now</th>
                  <th className="text-left font-medium py-2">Changed to</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {listing.pendingChanges.changes.map((c) => (
                  <tr key={c.field} className="align-top">
                    <td className="py-2 pr-4 text-luxury-black whitespace-nowrap">{c.label}</td>
                    <td className="py-2 pr-4 text-gray-400 line-through break-words max-w-xs">{c.from}</td>
                    <td className="py-2 text-luxury-black break-words max-w-xs">{c.to}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SectionCard>
      )}
      {listing.category === "REAL_ESTATE" && (
        <ListingPermitPanel
          listingId={listing.id}
          viewer="staff"
          canDecide={!listing.deleted}
          onChanged={onPermitChanged}
        />
      )}
      {!listing.deleted &&
        listing.adminRejectionReason &&
        ["CHANGES_REQUIRED", "REJECTED"].includes(listing.approvalStatus) && (
          <div className="p-4 bg-luxury-gold/5 border-l-2 border-luxury-gold text-sm text-luxury-black">
            <span className="font-medium">Reason shown to partner: </span>
            {listing.adminRejectionReason}
          </div>
        )}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {listing.publicationStatus === "LIVE" && listing.approvalStatus === "APPROVED" ? (
          <a
            href={`/details/${listing.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-luxury-gold hover:underline underline-offset-2"
          >
            View live listing <ExternalLink size={11} aria-hidden="true" />
          </a>
        ) : (
          <span className="text-xs text-gray-400">
            Not on the public website ({listing.publicationLabel ?? listing.publicationStatus}).
          </span>
        )}
        <span className="text-xs text-gray-400">Sponsored placement: none (organic ranking only).</span>
      </div>
      {(row.flags ?? []).length > 0 && (
        <div className="p-4 bg-rose-50/60 border-l-2 border-rose-500 text-sm">
          <p className="font-medium text-luxury-black mb-1">Check before approving</p>
          <ul className="list-disc ml-5 text-gray-600">
            {row.flags.map((f: string) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}
      {(listing.media?.photos ?? []).length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {listing.media.photos.slice(0, 8).map((src) => (
            <img loading="lazy" decoding="async" key={src} src={src} alt="" className="aspect-square object-cover" />
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SectionCard title="Listing">
          <dl className="space-y-2 text-sm">
            <DetailRow label="Reference" value={listing.publicRef} />
            <DetailRow label="Category" value={listing.categoryLabel} />
            <DetailRow label="Asset type" value={row.assetTypeLabel} />
            <DetailRow label="Offering" value={listing.pricing?.offeringLabel} />
            <DetailRow label="Price" value={fmtMoney(row.price, row.currency, row.priceOnRequest)} />
            {listing.category !== "REAL_ESTATE" && <DetailRow label="Licence" value={listing.licenseNumber} />}
            <DetailRow label="Location" value={row.location} />
          </dl>
        </SectionCard>
        <SectionCard title="Ownership">
          <dl className="space-y-2 text-sm">
            <DetailRow label="Company" value={listing.company?.name} />
            <DetailRow label="Owner" value={row.owner} />
            <DetailRow
              label="Assigned user"
              value={listing.agent ? `${listing.agent.name} (${listing.agent.email})` : null}
            />
            <DetailRow label="Submitted" value={fmtDate(listing.timestamps?.submittedAt)} />
            <DetailRow label="Created" value={fmtDate(listing.timestamps?.createdAt)} />
            <DetailRow label="Updated" value={fmtDate(listing.timestamps?.updatedAt)} />
          </dl>
        </SectionCard>
      </div>
      <AgentContactCard listing={listing} onChanged={setListing} />
      <SectionCard title="Description">
        <p className="text-sm text-slate-700 whitespace-pre-wrap">{listing.description}</p>
      </SectionCard>
      {Object.keys(details).length > 0 && (
        <SectionCard title="Category details">
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {Object.entries(details)
              .filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0))
              .map(([k, v]) => (
                <DetailRow
                  key={k}
                  label={k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                  value={Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v)}
                />
              ))}
          </dl>
        </SectionCard>
      )}
    </div>
  );

  return (
    <Drawer
      open
      onClose={onClose}
      width="max-w-5xl"
      title={row.title}
      subtitle={
        <span className="flex items-center gap-2 flex-wrap">
          <StatusPill status={row.approvalStatus} label={row.approvalLabel} />
          <StatusPill status={row.publicationStatus} label={row.publicationLabel} />
          <span>{row.company?.name}</span>
        </span>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-widest text-gray-500">Reviewer</span>
            {reviewerSelect}
          </div>
          {!canDecide(row) && row.pendingChanges && row.publicationStatus !== "DELETED" && (
            <div className="flex flex-wrap gap-3">
              <ActionButton size="md" tone="gold" onClick={() => onChangesDecision("approve")}>
                Approve changes
              </ActionButton>
              <ActionButton size="md" tone="danger" onClick={() => onChangesDecision("reject")}>
                Reject changes
              </ActionButton>
            </div>
          )}
          {canDecide(row) && (
            <div className="flex flex-wrap gap-3">
              <ActionButton size="md" tone="gold" onClick={() => onDecision("APPROVED")}>
                Approve
              </ActionButton>
              <ActionButton size="md" onClick={() => onDecision("CHANGES_REQUIRED")}>
                Request changes
              </ActionButton>
              <ActionButton size="md" tone="danger" onClick={() => onDecision("REJECTED")}>
                Reject
              </ActionButton>
            </div>
          )}
        </div>
      }
    >
      <ListingInsightsTabs listingId={row.id} viewer="staff" overview={overview} />
    </Drawer>
  );
}
