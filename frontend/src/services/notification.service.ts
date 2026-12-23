import { apiRequest } from "@/core/api";

export interface AppNotification {
  id: string;
  createdAt: string;
  /** CRITICAL / HIGH / MEDIUM / LOW; older alerts may still carry URGENT / ACTION_NEEDED / INFORMATION. */
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "URGENT" | "ACTION_NEEDED" | "INFORMATION";
  type: string;
  title: string;
  body: string;
  actionUrl: string | null;
  readAt: string | null;
  /** Set when the issue behind the alert was dealt with (reading does not resolve). */
  resolvedAt?: string | null;
  /** How many times the same issue was raised (grouped into this one alert). */
  occurrences?: number;
  lastTriggeredAt?: string | null;
}

export type NotificationFilter = "all" | "unread" | "action" | "overdue" | "information";

/** Sidebar badge counts; only the ones that apply to the user's role are present. */
export interface SidebarBadges {
  notifications: number;
  leads?: number;
  listings?: number;
  companyApprovals?: number;
  listingApprovals?: number;
  /** Closed deals waiting for verification (platform staff). */
  dealsPending?: number;
}

export type NotificationPage = {
  notifications: AppNotification[];
  unreadCount: number;
  counts?: { unread: number; action: number; overdue: number };
  pagination: { total: number; page: number; limit: number; totalPages: number };
};

export const NotificationService = {
  badges: async () => apiRequest<SidebarBadges>("/notifications/badges"),

  list: async (params?: { page?: number; limit?: number; filter?: NotificationFilter }) =>
    apiRequest<NotificationPage>("/notifications", { params }),

  markRead: async (id: string) => apiRequest(`/notifications/${id}/read`, { method: "PATCH" }),

  markAllRead: async () => apiRequest("/notifications/read-all", { method: "POST" }),
};
