import { logger } from "../lib/logger.js";
import { env } from "./env.js";

/**
 * Outgoing email, sent through Resend's REST API (https://resend.com/docs/api-reference/emails/send-email).
 *
 * Going live only needs the environment: RESEND_API_KEY (from the Resend
 * dashboard) and EMAIL_FROM (an address on a domain verified in Resend; while
 * testing, `onboarding@resend.dev`, which only delivers to the address the
 * Resend account was created with).
 *
 * Without RESEND_API_KEY nothing is sent: each message is logged instead so
 * local development keeps working.
 */

export interface EmailMessage {
	to: string;
	subject: string;
	html: string;
	text: string;
	/** Same key = same email: Resend sends it once even if the request is retried. */
	idempotencyKey?: string;
}

export type SendResult =
	| { delivered: true; id: string }
	/** `permanent`: retrying will not help (bad address, rejected by Resend, no key). */
	| { delivered: false; permanent: boolean; error: string };

const RESEND_URL = "https://api.resend.com/emails";
const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 15_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const emailConfigured = () => !!env.RESEND_API_KEY;

export const sendEmail = async (message: EmailMessage): Promise<SendResult> => {
	if (!env.RESEND_API_KEY) {
		logger.warn(`[email] RESEND_API_KEY is not set, so this email was not sent: "${message.subject}" to ${message.to}`);
		return {
			delivered: false,
			permanent: true,
			error: "Email is not configured",
		};
	}

	let lastError = "Unknown error";
	for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
		let retryAfterMs = 1000 * 2 ** (attempt - 1);
		try {
			const res = await fetch(RESEND_URL, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${env.RESEND_API_KEY}`,
					"Content-Type": "application/json",
					...(message.idempotencyKey ? { "Idempotency-Key": message.idempotencyKey } : {}),
				},
				body: JSON.stringify({
					from: env.EMAIL_FROM,
					to: [message.to],
					subject: message.subject,
					html: message.html,
					text: message.text,
				}),
				signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
			});
			const body = (await res.json().catch(() => ({}))) as {
				id?: string;
				message?: string;
				name?: string;
			};
			if (res.ok && body.id) return { delivered: true, id: body.id };

			lastError = `${res.status} ${body.name ?? ""} ${body.message ?? ""}`.trim();
			// Rate limited or a server problem: worth another try. Anything else
			// (invalid address, unverified domain, bad key) will fail the same way again.
			if (res.status !== 429 && res.status < 500) break;
			const retryAfter = Number(res.headers.get("retry-after"));
			if (Number.isFinite(retryAfter) && retryAfter > 0) retryAfterMs = retryAfter * 1000;
		} catch (error) {
			lastError = error instanceof Error ? error.message : String(error);
		}
		if (attempt < MAX_ATTEMPTS) await wait(retryAfterMs);
	}

	logger.error(`[email] Could not send "${message.subject}" to ${message.to}: ${lastError}`);
	const permanent = !/^(429|5\d\d)\b/.test(lastError) && !/abort|timeout|fetch failed|network/i.test(lastError);
	return { delivered: false, permanent, error: lastError };
};

// ─── Templates ───────────────────────────────────────────────

const HTML_ENTITIES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c] ?? c);

/** A link into the website (actionUrl paths start with "/"). */
export const siteUrl = (path = "/") =>
	`${env.FRONTEND_URL.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;

type Layout = {
	/** Shown under the subject line in the inbox list. */
	preheader: string;
	heading: string;
	/** Plain-text paragraphs; escaped here. */
	paragraphs: string[];
	/** A highlighted block, e.g. a one-time code. */
	highlight?: string;
	button?: { label: string; url: string };
	footnote?: string;
};

/** The house style: dark header with the gold wordmark, white card, dark button. */
const render = ({ preheader, heading, paragraphs, highlight, button, footnote }: Layout) => {
	const p = (text: string) =>
		`<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#334155;">${escapeHtml(text)}</p>`;
	const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;">
<tr><td style="background:#111111;padding:24px 32px;font-size:13px;letter-spacing:4px;color:#d4af37;font-weight:bold;">MY DUBAI BROKER</td></tr>
<tr><td style="padding:36px 32px 28px;">
<h1 style="margin:0 0 20px;font-size:22px;line-height:30px;font-weight:normal;color:#0f172a;font-family:Georgia,'Times New Roman',serif;">${escapeHtml(heading)}</h1>
${paragraphs.map(p).join("\n")}
${highlight ? `<p style="margin:8px 0 24px;padding:16px;background:#f5f5f5;border-left:3px solid #d4af37;font-size:30px;letter-spacing:10px;font-weight:bold;color:#0f172a;text-align:center;">${escapeHtml(highlight)}</p>` : ""}
${button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="background:#0f172a;"><a href="${escapeHtml(button.url)}" style="display:inline-block;padding:14px 28px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:bold;color:#ffffff;text-decoration:none;">${escapeHtml(button.label)}</a></td></tr></table>` : ""}
${footnote ? `<p style="margin:0;font-size:13px;line-height:20px;color:#888888;">${escapeHtml(footnote)}</p>` : ""}
</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #eeeeee;font-size:12px;line-height:18px;color:#888888;">My Dubai Broker · Dubai, United Arab Emirates</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
	const text = [
		heading,
		"",
		...paragraphs,
		...(highlight ? ["", highlight] : []),
		...(button ? ["", `${button.label}: ${button.url}`] : []),
		...(footnote ? ["", footnote] : []),
		"",
		"My Dubai Broker",
	].join("\n");
	return { html, text };
};

const ROLE_NAMES: Record<string, string> = {
	super_admin: "Super Admin",
	platform_reviewer: "Platform Reviewer",
	company_owner: "Company Owner",
	company_manager: "Company Manager",
	agent: "Agent",
};

export const emailTemplates = {
	/** The 6-digit code that confirms a new account's email address. */
	verificationCode: (params: { code: string; minutes: number }) => ({
		subject: `${params.code} is your My Dubai Broker verification code`,
		...render({
			preheader: `Your code expires in ${params.minutes} minutes.`,
			heading: "Confirm your email address",
			paragraphs: ["Enter this code on My Dubai Broker to confirm your email address and activate your account."],
			highlight: params.code,
			footnote: `The code expires in ${params.minutes} minutes. If you did not create an account, you can ignore this email.`,
		}),
	}),

	resetPassword: (params: { url: string }) => ({
		subject: "Reset your My Dubai Broker password",
		...render({
			preheader: "Choose a new password for your account.",
			heading: "Reset your password",
			paragraphs: ["We received a request to reset the password for your My Dubai Broker account."],
			button: { label: "Choose a new password", url: params.url },
			footnote:
				"The link expires in 1 hour. If you did not ask for this, you can ignore this email and your password stays the same.",
		}),
	}),

	invitation: (params: { companyName: string; role: string; inviteUrl: string; platformTeam?: boolean }) => {
		const team = params.platformTeam ? "the My Dubai Broker platform team" : params.companyName;
		return {
			subject: params.platformTeam
				? "You're invited to join the My Dubai Broker platform team"
				: `You're invited to join ${params.companyName} on My Dubai Broker`,
			...render({
				preheader: `Join ${team} as ${ROLE_NAMES[params.role] ?? params.role}.`,
				heading: "You're invited",
				paragraphs: [
					`You have been invited to join ${team}${params.platformTeam ? "" : " on My Dubai Broker"} as ${ROLE_NAMES[params.role] ?? params.role}.`,
					"Accept the invitation to set your name and password.",
				],
				button: { label: "Accept invitation", url: params.inviteUrl },
				footnote: "The invitation expires in 7 days. If you were not expecting it, you can ignore this email.",
			}),
		};
	},

	/** Every in-app notification, emailed once when it is first raised. */
	notification: (params: { title: string; body: string; url: string }) => ({
		subject: params.title,
		...render({
			preheader: params.body.slice(0, 120),
			heading: params.title,
			paragraphs: params.body.split(/\n+/).filter(Boolean),
			button: { label: "Open My Dubai Broker", url: params.url },
			footnote: "You receive this email because of activity on your My Dubai Broker account.",
		}),
	}),
};
