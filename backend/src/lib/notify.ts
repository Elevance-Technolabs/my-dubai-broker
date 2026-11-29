import type { NotificationPriority } from "../../generated/prisma/client.js";
import { prisma } from "../prisma/client.js";

/**
 * One place to raise in-app notifications (PDF Change 21).
 *
 * - Grouping: an alert with a `dedupeKey` is raised once per user; raising it
 *   again while it is still open bumps its count instead of adding a new row,
 *   and marks it unread again so it is not missed.
 * - Escalation: an alert raised repeatedly moves up one priority level
 *   (LOW → MEDIUM → HIGH → CRITICAL) every `ESCALATE_EVERY` repeats.
 * - Email: every notification is stored with `emailPending`, so connecting an
 *   email provider later only needs a sender that picks these up.
 * - Read ≠ resolved: `resolveNotifications` closes alerts when the issue
 *   behind them is dealt with; reading one does not.
 */

export type Priority = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

const LADDER: Priority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const ESCALATE_EVERY = 3;

export type NotifyInput = {
	userIds: (string | null | undefined)[];
	type: string;
	title: string;
	body: string;
	actionUrl?: string | null;
	priority: Priority;
	/** Same key = same issue; grouped and escalated instead of repeated. */
	dedupeKey?: string;
	/** For repeated checks: an open alert is raised again at most this often. */
	repeatAfterMinutes?: number;
};

const escalate = (priority: string, occurrences: number): Priority => {
	const base = LADDER.includes(priority as Priority) ? (priority as Priority) : "MEDIUM";
	const steps = Math.floor((occurrences - 1) / ESCALATE_EVERY);
	return LADDER[Math.min(LADDER.length - 1, LADDER.indexOf(base) + steps)]!;
};

export const notify = async (input: NotifyInput) => {
	const userIds = [...new Set(input.userIds.filter((id): id is string => !!id))];
	if (!userIds.length) return;
	const now = new Date();

	for (const userId of userIds) {
		if (input.dedupeKey) {
			const open = await prisma.notification.findFirst({
				where: { userId, dedupeKey: input.dedupeKey, resolvedAt: null },
				select: { id: true, occurrences: true, priority: true, lastTriggeredAt: true },
			});
			if (
				open &&
				input.repeatAfterMinutes &&
				open.lastTriggeredAt &&
				now.getTime() - open.lastTriggeredAt.getTime() < input.repeatAfterMinutes * 60_000
			) {
				continue; // still open and raised recently: nothing new to say
			}
			if (open) {
				const occurrences = open.occurrences + 1;
				await prisma.notification.update({
					where: { id: open.id },
					data: {
						occurrences,
						lastTriggeredAt: now,
						readAt: null,
						title: input.title,
						body: input.body,
						actionUrl: input.actionUrl ?? undefined,
						priority: escalate(input.priority, occurrences) as NotificationPriority,
						emailPending: true,
					},
				});
				continue;
			}
		}
		await prisma.notification.create({
			data: {
				userId,
				type: input.type,
				title: input.title,
				body: input.body,
				actionUrl: input.actionUrl ?? null,
				priority: input.priority as NotificationPriority,
				dedupeKey: input.dedupeKey ?? null,
				lastTriggeredAt: now,
				deliveredInApp: true,
				emailPending: true,
			},
		});
	}
};

/** Closes every open alert for an issue (for everyone it was sent to). */
export const resolveNotifications = async (dedupeKey: string | string[]) => {
	const keys = Array.isArray(dedupeKey) ? dedupeKey : [dedupeKey];
	if (!keys.length) return 0;
	const { count } = await prisma.notification.updateMany({
		where: { dedupeKey: { in: keys }, resolvedAt: null },
		data: { resolvedAt: new Date() },
	});
	return count;
};

/** Platform staff who should hear about an item: every super admin, plus its assigned reviewer. */
export const staffFor = async (assignedReviewerId?: string | null) => {
	const admins = await prisma.user.findMany({
		where: { role: "super_admin", banned: false },
		select: { id: true },
	});
	return [...admins.map((a) => a.id), assignedReviewerId ?? null];
};
