"use client";

import { Phone } from "lucide-react";
import { trackListingEvent } from "@/lib/tracking";

/** Opens the visitor's dialer with the agent's number. */
const CallAgent = ({ listingId, phone }: { listingId: string; phone: string }) => (
  <a
    href={`tel:${phone.replace(/[^+\d]/g, "")}`}
    onClick={() => trackListingEvent(listingId, "CALL_CLICK")}
    className="inline-flex items-center gap-2 mt-4 text-sm font-sans text-gold hover:text-gold-hover transition-colors duration-300"
  >
    <Phone size={16} aria-hidden="true" />
    Call Agent
  </a>
);

export default CallAgent;
