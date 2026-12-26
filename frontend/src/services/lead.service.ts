import { type ApiResponse, apiRequest } from "@/core/api";
import type { LeadDetail } from "@/types/api/lead";
import type { Pagination } from "@/types/api/shared";

export interface CreateLeadPayload {
  listingId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  preferredContact?: "call" | "whatsapp" | "email";
  sourcePage?: string;
  sourceForm?: string;
  message?: string;
}

export type ContactType = "CALL" | "WHATSAPP" | "EMAIL" | "MEETING";

export const CONTACT_TYPE_LABELS: Record<ContactType, string> = {
  CALL: "Call",
  WHATSAPP: "WhatsApp",
  EMAIL: "Email",
  MEETING: "Meeting",
};

export interface Lead {
  id: string;
  stage: string;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  message: string | null;
  createdAt: string;
  lastActivityAt: string | null;
  /** First logged contact (call, WhatsApp, email, meeting); null = not answered yet. */
  firstRespondedAt: string | null;
  nextFollowUpAt: string | null;
  isDuplicate: boolean;
  listing: { id: string; title: string; publicRef: string };
  assignedTo: { id: string; name: string; email: string } | null;
}

interface LeadsResult {
  leads: Lead[];
  pagination: Pagination;
}

type LeadListParams = { stage?: string; page: number; limit: number };

export const LeadService = {
  create: async (data: CreateLeadPayload): Promise<ApiResponse<{ id: string }>> => {
    return apiRequest("/leads", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getMyLeads: (params: LeadListParams) => apiRequest<LeadsResult>("/leads/my-leads", { params }),

  getCompanyLeads: (params: LeadListParams) => apiRequest<LeadsResult>("/leads", { params }),

  /** `contact`: how the customer was reached, logged with the change (needed for an unanswered lead → Contacted). */
  updateStage: async (id: string, stage: string, note?: string, contact?: { type: ContactType; note?: string }) => {
    return apiRequest(`/leads/${id}/stage`, {
      method: "PATCH",
      body: JSON.stringify({ stage, note, contact }),
    });
  },

  /** Logs a contact with the customer (counts as a response) or a note. */
  addActivity: async (id: string, type: ContactType | "NOTE", note?: string) => {
    return apiRequest(`/leads/${id}/activities`, {
      method: "POST",
      body: JSON.stringify({ type, note }),
    });
  },

  /** Hands the lead to another member of the company (owner / manager). */
  assign: async (id: string, assigneeId: string) =>
    apiRequest<Lead>(`/leads/${id}/assign`, { method: "POST", body: JSON.stringify({ assigneeId }) }),

  getById: async (id: string) => apiRequest<LeadDetail>(`/leads/${id}`),

  scheduleFollowUp: async (id: string, scheduledAt: string, note?: string) =>
    apiRequest(`/leads/${id}/follow-ups`, { method: "POST", body: JSON.stringify({ scheduledAt, note }) }),

  updateFollowUp: async (
    id: string,
    followUpId: string,
    change: { action: "complete" | "reschedule" | "cancel"; scheduledAt?: string; note?: string },
  ) => apiRequest(`/leads/${id}/follow-ups/${followUpId}`, { method: "PATCH", body: JSON.stringify(change) }),
};
