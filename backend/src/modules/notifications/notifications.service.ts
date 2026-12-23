import type { NotificationPriority, Prisma } from "../../../generated/prisma/client.js";
import { userHasCapability } from "../../middleware/permissions.js";
import { prisma } from "../../prisma/client.js";
import type { SessionUser } from "../../types/session.js";
import { AppError } from "../../utils/AppError.js";
import { type Page, pageInfo, skipOf } from "../../utils/pagination.js";

/** In-app notification centre (plan Section 17): each user sees only their own. */

// Older alerts use the earlier three levels; they read as High / Medium / Low.
const ACTION_PRIORITIES: NotificationPriority[] = ["CRITICAL", "HIGH", "MEDIUM", "URGENT", "ACTION_NEEDED"];
const INFO_PRIORITIES: NotificationPriority[] = ["LOW", "INFORMATION"];

/** The notification centre's tabs (PDF Change 21). Read is not resolved. */
const FILTERS = {
	all: {},
	unread: { readAt: null },
	action: { resolvedAt: null, priority: { in: ACTION_PRIORITIES } },
	overdue: { resolvedAt: null, type: { endsWith: "_overdue" } },
	information: { priority: { in: INFO_PRIORITIES } },
} satisfies Record<string, Prisma.NotificationWhereInput>;

export type NotificationFilter = keyof typeof FILTERS;
export const NOTIFICATION_FILTERS = Object.keys(FILTERS) as NotificationFilter[];

export const listNotifications = async (userId: string, page: Page, filter: NotificationFilter) => {
	const mine = { userId };
	const where: Prisma.NotificationWhereInput = { ...mine, ...FILTERS[filter] };

	const [notifications, total, unread, action, overdue] = await Promise.all([
		prisma.notification.findMany({
			where,
			orderBy: { createdAt: "desc" },
			skip: skipOf(page),
			take: page.limit,
		}),
		prisma.notification.count({ where }),
		prisma.notification.count({ where: { ...mine, ...FILTERS.unread } }),
		prisma.notification.count({ where: { ...mine, ...FILTERS.action } }),
		prisma.notification.count({ where: { ...mine, ...FILTERS.overdue } }),
	]);

	return {
		notifications,
		unreadCount: unread,
		counts: { unread, action, overdue },
		pagination: pageInfo(total, page),
	};
};

export const markRead = async (id: string, userId: string) => {
	const notification = await prisma.notification.findUnique({ where: { id } });
	if (!notification || notification.userId !== userId) throw new AppError("Notification not found", 404);
	return prisma.notification.update({
		where: { id },
		data: { readAt: notification.readAt ?? new Date() },
	});
};

export const markAllRead = async (userId: string) => {
	const { count } = await prisma.notification.updateMany({
		where: { userId, readAt: null },
		data: { readAt: new Date() },
	});
	return count;
};

// ─── Sidebar badges ──────────────────────────────────────────

const unreadCount = (userId: string) => prisma.notification.count({ where: { userId, readAt: null } });

/** Companies, listings and deals waiting for review; a reviewer's count covers only their own. */
const staffBadges = async (user: SessionUser) => {
	const mine = user.role === "platform_reviewer" ? { assignedReviewerId: user.id } : {};
	const [notifications, companyApprovals, listingApprovals, dealsPending] = await Promise.all([
		unreadCount(user.id),
		prisma.company.count({
			where: { ...mine, status: { in: ["SUBMITTED", "PENDING_REVIEW"] } },
		}),
		prisma.listing.count({
			where: {
				...mine,
				publicationStatus: { not: "DELETED" },
				OR: [{ approvalStatus: { in: ["SUBMITTED", "PENDING_REVIEW"] } }, { pendingChangesAt: { not: null } }],
			},
		}),
		prisma.dealClaim.count({ where: { status: "SUBMITTED", company: mine } }),
	]);
	return { notifications, companyApprovals, listingApprovals, dealsPending };
};

/** Drafts of agents who can't submit to the platform themselves: they wait for the owner or manager. */
const draftsWaitingForManagement = async (companyId: string) => {
	const agents = await prisma.user.findMany({
		where: { companyId, role: "agent", banned: { not: true } },
		select: { id: true, role: true },
	});
	const canSubmit = await Promise.all(
		agents.map((agent) => userHasCapability(agent.id, agent.role, "listings.submit_to_platform")),
	);
	const waiting = agents.filter((_, i) => !canSubmit[i]).map((agent) => agent.id);
	if (waiting.length === 0) return 0;
	return prisma.listing.count({
		where: {
			companyId,
			creatorId: { in: waiting },
			approvalStatus: "DRAFT",
			publicationStatus: { not: "DELETED" },
		},
	});
};

/**
 * Counts for the sidebar badges, by role (one request for all of them):
 * - everyone: unread notifications
 * - company owner / manager: new leads (company), agent drafts waiting for them
 * - agent: new leads assigned to them, their listings with changes required
 * - platform staff: companies, listings and deals waiting for review
 */
export const getBadges = async (user: SessionUser) => {
	const { id: userId, role, companyId } = user;
	if (role === "super_admin" || role === "platform_reviewer") return staffBadges(user);
	if (!companyId) return { notifications: await unreadCount(userId) };

	const isManagement = role === "company_owner" || role === "company_manager";
	const [notifications, leads, listings] = await Promise.all([
		unreadCount(userId),
		prisma.lead.count({
			where: {
				companyId,
				stage: "NEW",
				...(isManagement ? {} : { assignedToId: userId }),
			},
		}),
		isManagement
			? draftsWaitingForManagement(companyId)
			: prisma.listing.count({
					where: {
						companyId,
						creatorId: userId,
						approvalStatus: "CHANGES_REQUIRED",
						publicationStatus: { not: "DELETED" },
					},
				}),
	]);
	return { notifications, leads, listings };
};
