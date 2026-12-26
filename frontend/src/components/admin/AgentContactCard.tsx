"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { SectionCard } from "@/components/admin/Cards";
import { DetailRow } from "@/components/admin/DetailRow";
import { AdminService } from "@/services/admin.service";
import type { ListingRecord } from "@/types/listingRecord";

const visibilityOf = ({ showPhone, phoneBlocked }: NonNullable<ListingRecord["contact"]>) => {
  if (phoneBlocked) return "Hidden by the platform";
  return showPhone ? "Shown on the live listing" : "Hidden: the company did not ask to show it";
};

/** The listing's agent, and the platform's say over showing the number to visitors. */
export function AgentContactCard({
  listing,
  onChanged,
}: {
  listing: ListingRecord;
  onChanged: (listing: ListingRecord) => void;
}) {
  const [saving, setSaving] = useState(false);
  const { contact } = listing;
  if (!contact) return null;

  const toggle = async () => {
    setSaving(true);
    const res = await AdminService.setAgentPhoneBlocked(listing.id, !contact.phoneBlocked);
    setSaving(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Could not change the agent number");
      return;
    }
    toast.success(contact.phoneBlocked ? "Agent number allowed" : "Agent number hidden");
    onChanged(res.data);
  };

  return (
    <SectionCard
      title="Agent contact"
      actions={
        contact.phone && !listing.deleted ? (
          <ActionButton onClick={toggle} loading={saving} tone={contact.phoneBlocked ? "outline" : "danger"}>
            {contact.phoneBlocked ? "Allow number" : "Hide number"}
          </ActionButton>
        ) : undefined
      }
    >
      <dl className="space-y-2 text-sm">
        <DetailRow label="Agent name (never shown to visitors)" value={contact.name} />
        <DetailRow label="Agent number" value={contact.phone} />
        <DetailRow label="Number for visitors" value={contact.phone ? visibilityOf(contact) : null} />
        <DetailRow label="Email (never shown to visitors)" value={contact.email} />
      </dl>
    </SectionCard>
  );
}
