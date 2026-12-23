"use client";

import type React from "react";
import AuthGuard from "@/components/auth/AuthGuard";
import { UserRole } from "@/types/enums";

// Platform staff (a reviewer sees only deals of companies assigned to them). The shared panel is in (panel)/layout.tsx.
export default function SectionLayout({ children }: { children: React.ReactNode }) {
  return <AuthGuard allowedRoles={[UserRole.SUPER_ADMIN, UserRole.PLATFORM_REVIEWER]}>{children}</AuthGuard>;
}
