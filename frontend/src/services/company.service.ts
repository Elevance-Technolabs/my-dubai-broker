import { apiRequest } from "@/core/api";
import type { CompanyDashboard, CompanyRecord, TeamMemberProfile } from "@/types/api/company";
import type { UserRole } from "@/types/enums";

export interface CompanyUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  banned: boolean;
  banReason: string | null;
  createdAt: string;
  permissions?: Record<string, boolean> | null;
}

export const CompanyService = {
  async updateOnboarding(data: Record<string, unknown>) {
    return apiRequest("/companies/onboarding", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getOnboardingStatus() {
    return apiRequest("/companies/onboarding/status", {
      method: "GET",
    });
  },

  async getMyCompany() {
    return apiRequest<CompanyRecord | null>("/companies/me");
  },

  /** Owner sends the registration back for review after changes were requested. */
  async resubmitRegistration(data: Record<string, unknown>) {
    return apiRequest<CompanyRecord>("/companies/me/registration", { method: "PUT", body: JSON.stringify(data) });
  },

  async getCompanyUsers() {
    return apiRequest<CompanyUser[]>("/companies/me/users");
  },

  /** A team member's profile: listings, assigned leads, response performance and activity (owner / manager). */
  async getTeamMemberProfile(userId: string) {
    return apiRequest<TeamMemberProfile>(`/companies/me/users/${userId}/profile`);
  },

  async deactivateUser(userId: string, reason?: string) {
    return apiRequest<{ reassignedLeads: number }>(`/companies/me/users/${userId}/deactivate`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  async reactivateUser(userId: string) {
    return apiRequest(`/companies/me/users/${userId}/reactivate`, {
      method: "POST",
    });
  },

  async updateUserPermissions(userId: string, permissions: Record<string, boolean>) {
    return apiRequest(`/companies/me/users/${userId}/permissions`, {
      method: "PATCH",
      body: JSON.stringify({ permissions }),
    });
  },

  /** Owner / manager / agent dashboard numbers and action items. */
  async getDashboard(params?: { from?: string; to?: string; agentId?: string }) {
    return apiRequest<CompanyDashboard>("/companies/me/dashboard", {
      params: params ? Object.fromEntries(Object.entries(params).filter(([, v]) => v)) : undefined,
    });
  },
};
