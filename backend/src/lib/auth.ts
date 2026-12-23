import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, bearer, emailOTP } from "better-auth/plugins";
import { prisma } from "../prisma/client.js";
import { CLIENT_IP_HEADER } from "../utils/clientIp.js";
import { emailConfigured, emailTemplates, sendEmail } from "./email.js";
import { env } from "./env.js";
import { hashPassword, verifyPassword } from "./password.js";

const isProd = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";

/** A sign-up code is valid for 10 minutes. */
export const VERIFICATION_CODE_MINUTES = 10;

export const auth = betterAuth({
	trustedOrigins: env.CORS_ORIGINS,
	advanced: {
		// The built-in sign-in limit counts by address; without one, all visitors share a single count.
		ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER, "x-forwarded-for"] },
		defaultCookieAttributes: {
			sameSite: isProd ? "none" : "lax",
			secure: isProd,
		},
	},
	database: prismaAdapter(prisma, {
		provider: "postgresql",
	}),
	// A new account works once its email is confirmed with a 6-digit code
	// (emailOTP below). Company owners get the code when they sign up
	// (companies.service); invited users confirm their email by opening the
	// invitation link, so they are created already verified. Signing in to an
	// unconfirmed account sends a fresh code.
	emailVerification: {
		sendOnSignUp: false,
		sendOnSignIn: true,
	},
	// Accounts are created server-side only (onboarding, invitations), and
	// sign-in is by password: the email-otp plugin is used just to confirm
	// email addresses, so its other routes are switched off.
	disabledPaths: [
		"/sign-up/email",
		"/sign-in/email-otp",
		"/email-otp/check-verification-otp",
		"/email-otp/request-password-reset",
		"/forget-password/email-otp",
		"/email-otp/reset-password",
		"/email-otp/request-email-change",
		"/email-otp/change-email",
	],
	user: {
		additionalFields: {
			role: {
				type: "string",
				// "agent" is the least-privileged role (matches the Prisma
				// User.role column's own @default) — every path that creates a
				// user (onboarding, invitations) sets this explicitly afterward
				// regardless. "user" is NOT a valid UserRole enum value and will
				// make signUpEmail fail with FAILED_TO_CREATE_USER.
				defaultValue: "agent",
			},
			companyId: {
				type: "string",
				required: false,
			},
		},
	},
	session: {
		additionalFields: {
			companyId: {
				type: "string",
			},
		},
	},
	plugins: [
		// The admin() plugin sets its own default role on every new user via
		// a databaseHooks.user.create.before hook — options.defaultRole,
		// which otherwise defaults to "user" and overrides whatever
		// additionalFields.role.defaultValue says above. "user" is not a
		// valid UserRole. This is the option that actually controls it.
		admin({ defaultRole: "agent" }),
		emailOTP({
			otpLength: 6,
			expiresIn: VERIFICATION_CODE_MINUTES * 60,
			allowedAttempts: 5,
			disableSignUp: true,
			// The verification email is this code, not a link.
			overrideDefaultEmailVerification: true,
			sendVerificationOTP: async ({ email, otp, type }) => {
				if (type !== "email-verification") return;
				// Nothing to confirm for an address that is already verified.
				const user = await prisma.user.findUnique({
					where: { email },
					select: { emailVerified: true },
				});
				if (!user || user.emailVerified) return;
				const result = await sendEmail({
					to: email,
					...emailTemplates.verificationCode({
						code: otp,
						minutes: VERIFICATION_CODE_MINUTES,
					}),
				});
				// Without an email provider (local development) the code is in the server log.
				if (!result.delivered && emailConfigured()) {
					throw new Error("The verification code could not be sent. Please try again.");
				}
			},
		}),
		// Accepts `Authorization: Bearer <token>` as an alternative to the
		// session cookie. The deployed frontend (vercel.app) and backend
		// (onrender.com) are different sites, so browsers that block
		// third-party cookies never send the cookie back — the frontend
		// stores the `set-auth-token` response header and sends it instead.
		bearer(),
	],
	emailAndPassword: {
		requireEmailVerification: true,
		enabled: true,
		sendResetPassword: async ({ user, url }) => {
			await sendEmail({
				to: user.email,
				...emailTemplates.resetPassword({ url }),
			});
		},
		// Tuned scrypt cost (r=8 instead of better-auth's default r=16) — see
		// ./password.ts for why. Must match prisma/seed.ts's hashPassword.
		password: {
			hash: hashPassword,
			verify: verifyPassword,
		},
	},
});
