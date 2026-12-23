import { emailConfigured, emailTemplates, sendEmail, siteUrl } from "../../lib/email.js";
import { logger } from "../../lib/logger.js";
import { prisma } from "../../prisma/client.js";
import { DAY_MS } from "../../utils/time.js";

/**
 * Emails each notification once, when it is first raised.
 *
 * Every new notification row is stored with `emailPending` (the column
 * default); raising the same alert again only bumps its count, so it is not
 * emailed twice. This job picks pending rows up every few seconds, claims each
 * one before sending (two servers never send the same row) and records the
 * delivery. A failed send is retried on the next run unless retrying cannot
 * help; anything older than a day is dropped rather than sent late.
 */

const INTERVAL_MS = 30_000;
const BATCH_SIZE = 50;
const MAX_AGE_MS = DAY_MS;
const STAFF_ROLES = ["super_admin", "platform_reviewer"];

export const sendPendingNotificationEmails = async () => {
	if (!emailConfigured()) return;

	// Too old to be useful: drop them rather than email yesterday's news.
	await prisma.notification.updateMany({
		where: {
			emailPending: true,
			createdAt: { lt: new Date(Date.now() - MAX_AGE_MS) },
		},
		data: { emailPending: false },
	});

	const pending = await prisma.notification.findMany({
		where: { emailPending: true },
		orderBy: { createdAt: "asc" },
		take: BATCH_SIZE,
		select: {
			id: true,
			title: true,
			body: true,
			actionUrl: true,
			user: { select: { email: true, role: true, banned: true } },
		},
	});

	for (const n of pending) {
		// Claim it first: only the run that flips the flag sends it.
		const { count } = await prisma.notification.updateMany({
			where: { id: n.id, emailPending: true },
			data: { emailPending: false },
		});
		if (count === 0 || n.user.banned) continue;

		// Links open the item; without one, the sign-in page the user uses.
		const fallback = STAFF_ROLES.includes(n.user.role) ? "/admin-login" : "/login";
		const result = await sendEmail({
			to: n.user.email,
			...emailTemplates.notification({
				title: n.title,
				body: n.body,
				url: siteUrl(n.actionUrl ?? fallback),
			}),
			idempotencyKey: `notification-${n.id}`,
		});

		if (result.delivered) {
			await prisma.notification.update({
				where: { id: n.id },
				data: { deliveredEmail: true, sentAt: new Date() },
			});
		} else if (!result.permanent) {
			// Worth another try on the next run (same idempotency key, so never twice).
			await prisma.notification.update({
				where: { id: n.id },
				data: { emailPending: true },
			});
		}
	}
};

export const startNotificationEmailJob = () => {
	let running = false;
	const run = async () => {
		if (running) return; // a slow run is never overlapped
		running = true;
		try {
			await sendPendingNotificationEmails();
		} catch (error) {
			logger.error({ err: error }, "[email] Notification emails failed");
		} finally {
			running = false;
		}
	};
	setInterval(run, INTERVAL_MS).unref();
};
