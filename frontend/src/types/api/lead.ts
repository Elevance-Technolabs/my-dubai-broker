import type { CompanyCategory } from "../enums";
import type { ListingStatusPair, PersonRef, PersonWithEmail } from "./shared";

export type FollowUp = {
  id: string;
  scheduledAt: string;
  completedAt: string | null;
  cancelled: boolean;
  note: string | null;
  createdBy: PersonRef | null;
};

export type LeadActivity = {
  id: string;
  type: string;
  note: string | null;
  metadata: Record<string, string> | null;
  createdAt: string;
  actor: PersonRef | null;
};

/** Prices as stored (decimals arrive as text). */
type LeadListingPrices = {
  [field in "salePrice" | "annualRent" | "monthlyRent" | "dailyRate" | "charterRate"]: string | null;
};

/** One enquiry with its history (backend: leads.service.ts, `getLeadById`). */
export type LeadDetail = {
  id: string;
  createdAt: string;
  stage: string;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  customerCountry: string | null;
  preferredContact: string | null;
  message: string | null;
  sourcePage: string | null;
  sourceForm: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
  firstOpenedAt: string | null;
  firstRespondedAt: string | null;
  lastActivityAt: string | null;
  nextFollowUpAt: string | null;
  isDuplicate: boolean;
  listing: {
    id: string;
    title: string;
    publicRef: string;
    category: CompanyCategory;
    photoUrls: string[];
    currency: string;
  } & LeadListingPrices &
    ListingStatusPair;
  company: PersonRef & { leadSlaMinutes: number };
  assignedTo: PersonWithEmail | null;
  activities: LeadActivity[];
  followUps: FollowUp[];
  dealClaims: { id: string; status: string; dealType: string; value: string; currency: string; createdAt: string }[];
};
