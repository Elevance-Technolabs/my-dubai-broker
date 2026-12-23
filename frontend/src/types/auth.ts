// There is no client-side registration payload — every account is created
// server-side (company onboarding, invitation acceptance).

import type { UserRole } from "./enums";

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

/** The account fields the app uses; the backend adds the role and company. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  companyId: string | null;
}
