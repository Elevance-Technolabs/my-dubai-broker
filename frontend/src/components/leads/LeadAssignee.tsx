import { UserRound, UserRoundX } from "lucide-react";
import type { Lead } from "@/services/lead.service";

const BOX_CLASS = "inline-flex items-center gap-2 border px-2.5 py-1.5 text-xs";

/** Who handles a lead, made to stand out: owners and managers look for this first. */
export default function LeadAssignee({ assignee, viewerId }: { assignee: Lead["assignedTo"]; viewerId?: string }) {
  if (!assignee) {
    return (
      <span className={`${BOX_CLASS} border-amber-300 bg-amber-50 font-medium text-amber-800`}>
        <UserRoundX size={14} aria-hidden="true" /> Unassigned
      </span>
    );
  }
  return (
    <span className={`${BOX_CLASS} border-luxury-gold/50 bg-luxury-gold/5 text-gray-600`}>
      <UserRound size={14} className="text-luxury-gold" aria-hidden="true" />
      <span>
        Assigned to{" "}
        <span className="font-medium text-luxury-black">{assignee.id === viewerId ? "you" : assignee.name}</span>
      </span>
    </span>
  );
}
