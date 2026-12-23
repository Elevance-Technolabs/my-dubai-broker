import { apiRequest } from "@/core/api";
import type { Pagination, QueryFilters } from "@/types/api/shared";

export type DealType = "SALE" | "RENTAL" | "CHARTER";
export type DealStatus = "SUBMITTED" | "MORE_INFO_REQUIRED" | "APPROVED" | "REJECTED";

export const DEAL_STATUS_LABELS: Record<DealStatus, string> = {
  SUBMITTED: "Awaiting verification",
  MORE_INFO_REQUIRED: "More information needed",
  APPROVED: "Verified",
  REJECTED: "Not verified",
};

export const DEAL_TYPE_LABELS: Record<DealType, string> = { SALE: "Sale", RENTAL: "Rental", CHARTER: "Charter" };

export interface DealClaim {
  id: string;
  createdAt: string;
  leadId: string;
  dealType: DealType;
  value: number;
  currency: string;
  transactionDate: string;
  notes: string | null;
  status: DealStatus;
  decisionReason: string | null;
  reviewedAt: string | null;
  evidence: { index: number; name: string; contentType: string; size: number }[];
  lead: {
    id: string;
    customerName: string;
    createdAt: string;
    stage: string;
    sourceForm: string | null;
    isDuplicate: boolean;
  };
  listing: { id: string; title: string; publicRef: string; category: string };
  company: { id: string; name: string };
  agent: { id: string; name: string; email: string };
  submittedBy: { id: string; name: string };
  reviewer: { id: string; name: string } | null;
}

export type DealQueue = {
  claims: DealClaim[];
  summary: Partial<Record<DealStatus, number>>;
  pagination: Pagination;
};

export type DealInput = {
  dealType: DealType;
  value: number;
  currency: string;
  transactionDate: string;
  notes?: string;
  evidence: { uploadId: string; name: string }[];
};

/** Verified MDB-generated transactions: companies report, the platform verifies. */
export const DealService = {
  listMine: async () => apiRequest<DealClaim[]>("/deals"),
  submit: async (leadId: string, input: DealInput) =>
    apiRequest<DealClaim>("/deals", { method: "POST", body: JSON.stringify({ leadId, ...input }) }),
  update: async (id: string, input: DealInput) =>
    apiRequest<DealClaim>(`/deals/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  get: async (id: string) => apiRequest<DealClaim>(`/deals/${id}`),
  evidenceLink: async (id: string, index: number) =>
    apiRequest<{ url: string; name: string; contentType: string }>(`/deals/${id}/evidence/${index}`),
  reviewQueue: async (params: QueryFilters) =>
    apiRequest<DealQueue>("/deals/review", {
      params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null)),
    }),
  decide: async (id: string, decision: "APPROVED" | "REJECTED" | "MORE_INFO_REQUIRED", reason?: string) =>
    apiRequest<DealClaim>(`/deals/${id}/decision`, { method: "POST", body: JSON.stringify({ decision, reason }) }),
};
