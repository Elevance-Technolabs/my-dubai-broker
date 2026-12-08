import { apiRequest } from "@/core/api";

export interface CompanyUser {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  banned: boolean;
  banReason: string | null;
  createdAt: string;
  permissions?: Record<string, boolean> | null;
}

export const CompanyService = {
  async updateOnboarding(data: any) {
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
    return apiRequest<any>("/companies/me");
  },

  /** Owner sends the registration back for review after changes were requested. */
  async resubmitRegistration(data: Record<string, any>) {
    return apiRequest<any>("/companies/me/registration", { method: "PUT", body: JSON.stringify(data) });
  },

  async getCompanyUsers() {
    return apiRequest<CompanyUser[]>("/companies/me/users");
  },

  /** A team member's profile: listings, assigned leads, response performance and activity (owner / manager). */
  async getTeamMemberProfile(userId: string) {
    return apiRequest<any>(`/companies/me/users/${userId}/profile`);
  },

  async deactivateUser(userId: string, reason?: string) {
    return apiRequest(`/companies/me/users/${userId}/deactivate`, {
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
  async getDashboard(params?: { from?: string; to?: string; category?: string; agentId?: string }) {
    return apiRequest<any>("/companies/me/dashboard", {
      params: params
        ? Object.fromEntries(Object.entries(params).filter(([, v]) => v))
        : undefined,
    });
  },
};
