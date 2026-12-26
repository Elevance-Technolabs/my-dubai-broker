"use client";

import { AlertOctagon, AlertTriangle, ArrowRight, BellRing, Info } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState } from "@/components/admin/Cards";
import { Tabs } from "@/components/admin/Navigation";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { Pill } from "@/components/admin/Pill";
import { Spinner } from "@/components/admin/Spinner";
import { usePagination } from "@/lib/usePagination";
import { cn } from "@/lib/utils/cn";
import { fmtGst } from "@/lib/utils/format";
import {
  type AppNotification,
  type NotificationFilter,
  type NotificationPage,
  NotificationService,
} from "@/services/notification.service";

const LEVELS = {
  CRITICAL: { label: "Critical", tone: "red" as const, Icon: AlertOctagon, color: "text-rose-600" },
  HIGH: { label: "High", tone: "amber" as const, Icon: AlertTriangle, color: "text-amber-500" },
  MEDIUM: { label: "Medium", tone: "gold" as const, Icon: BellRing, color: "text-luxury-gold" },
  LOW: { label: "Information", tone: "blue" as const, Icon: Info, color: "text-blue-500" },
};
// Alerts raised before the four levels existed.
const LEGACY: Record<string, keyof typeof LEVELS> = { URGENT: "HIGH", ACTION_NEEDED: "MEDIUM", INFORMATION: "LOW" };
const levelOf = (p: string) => LEVELS[(LEGACY[p] ?? p) as keyof typeof LEVELS] ?? LEVELS.LOW;

const EMPTY: Record<NotificationFilter, string> = {
  all: "No notifications yet.",
  unread: "You're all caught up.",
  action: "Nothing needs your action right now.",
  overdue: "Nothing is overdue.",
  information: "No information updates.",
};

function NotificationRow({ notification: n, onRead }: { notification: AppNotification; onRead: () => void }) {
  const level = levelOf(n.priority);
  const resolved = !!n.resolvedAt;
  const content = (
    <div
      className={cn(
        "flex gap-4 p-4 border transition-colors",
        n.readAt ? "bg-white border-gray-100" : "bg-gold/5 border-gold/30",
        resolved ? "opacity-70" : "",
      )}
    >
      <level.Icon size={20} className={cn("shrink-0 mt-0.5", resolved ? "text-gray-300" : level.color)} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className={cn("text-sm text-luxury-black", n.readAt ? "" : "font-medium")}>{n.title}</p>
          <Pill tone={level.tone}>{level.label}</Pill>
          {resolved && <Pill tone="green">Resolved</Pill>}
          {(n.occurrences ?? 1) > 1 && <Pill>Raised {n.occurrences} times</Pill>}
        </div>
        <p className="text-sm text-gray-600 mt-1">{n.body}</p>
        <p className="text-xs text-gray-400 mt-1.5 flex items-center gap-3 flex-wrap">
          {fmtGst(n.lastTriggeredAt ?? n.createdAt)}
          {resolved && <span>Resolved {fmtGst(n.resolvedAt)}</span>}
          {n.actionUrl && (
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.15em] text-luxury-gold">
              Open <ArrowRight size={11} />
            </span>
          )}
        </p>
      </div>
      {!n.readAt && <span className="w-2 h-2 rounded-full bg-gold mt-2 shrink-0" role="img" aria-label="Unread" />}
    </div>
  );
  return n.actionUrl ? (
    <Link href={n.actionUrl} onClick={onRead} className="block">
      {content}
    </Link>
  ) : (
    <button
      type="button"
      onClick={onRead}
      title={n.readAt ? undefined : "Mark as read"}
      className={cn("block w-full text-left", n.readAt ? "cursor-default" : "cursor-pointer")}
    >
      {content}
    </button>
  );
}

/** Notification centre (PDF Change 21): every role sees only its own. Read is not the same as resolved. */
export default function NotificationsView() {
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const paging = usePagination();
  const { page, pageSize, setPage } = paging;
  const [data, setData] = useState<NotificationPage | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await NotificationService.list({ page, limit: pageSize, filter });
    if (res.success && res.data) setData(res.data);
    else toast.error(res.error || "Failed to load notifications");
    setLoading(false);
  }, [page, pageSize, filter]);

  useEffect(() => {
    load();
  }, [load]);

  /** Marks one notification read in place (no reload), and tells the sidebar badge. */
  const markRead = async (n: AppNotification) => {
    if (n.readAt) return;
    const readAt = new Date().toISOString();
    setData((d) =>
      d
        ? {
            ...d,
            unreadCount: Math.max(0, d.unreadCount - 1),
            counts: d.counts ? { ...d.counts, unread: Math.max(0, d.counts.unread - 1) } : d.counts,
            notifications: d.notifications.map((x) => (x.id === n.id ? { ...x, readAt } : x)),
          }
        : d,
    );
    const res = await NotificationService.markRead(n.id);
    if (res.success) window.dispatchEvent(new Event("notifications:changed"));
    else load();
  };

  const markAll = async () => {
    const res = await NotificationService.markAllRead();
    if (res.success) {
      toast.success("All notifications marked as read");
      window.dispatchEvent(new Event("notifications:changed"));
      load();
    } else toast.error(res.error || "Failed to update notifications");
  };

  const items = data?.notifications ?? [];
  const counts = data?.counts;

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title="Notifications"
        subtitle={
          data ? `${data.unreadCount} unread${counts?.action ? ` · ${counts.action} need action` : ""}` : undefined
        }
        actions={
          <ActionButton className="h-10" disabled={!data?.unreadCount} onClick={markAll}>
            Mark all as read
          </ActionButton>
        }
      />
      <Tabs
        className="mb-6"
        active={filter}
        onChange={(f) => {
          setFilter(f);
          setPage(1);
        }}
        tabs={[
          { key: "all", label: "All" },
          { key: "unread", label: "Unread", count: counts?.unread ?? data?.unreadCount },
          { key: "action", label: "Action needed", count: counts?.action },
          { key: "overdue", label: "Overdue", count: counts?.overdue },
          { key: "information", label: "Information" },
        ]}
      />
      {loading && !data ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState message={EMPTY[filter]} />
      ) : (
        <div className={cn("space-y-2", loading ? "opacity-60" : "")}>
          {items.map((n) => (
            <NotificationRow key={n.id} notification={n} onRead={() => markRead(n)} />
          ))}
        </div>
      )}
      <Pagination paging={paging} total={data?.pagination?.total} />
    </div>
  );
}
