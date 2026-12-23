import { z } from "zod";

const envSchema = z.object({
	NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

	PORT: z
		.preprocess((val) => (val === "" || val === undefined ? undefined : val), z.coerce.number().min(1).max(65535))
		.default(4000),

	R2_ACCOUNT_ID: z.string().min(1),
	R2_ACCESS_KEY_ID: z.string().min(1),
	R2_SECRET_ACCESS_KEY: z.string().min(1),
	R2_BUCKET_NAME: z.string().min(1),
	R2_PUBLIC_URL: z.string().url(),

	CORS_ORIGINS: z
		.string()
		.default("http://localhost:3000")
		.transform((val) => val.split(",").map((origin) => origin.trim())),

	// Off while the site is only used for internal testing; set to "on" for the public launch.
	RATE_LIMIT: z.enum(["on", "off"]).default("off"),

	// Used to build links inside outgoing emails (invites, notifications).
	FRONTEND_URL: z.string().url().default("http://localhost:3000"),

	// Email is sent through Resend (src/lib/email.ts). Without a key nothing is
	// sent and each email is logged instead.
	RESEND_API_KEY: z.preprocess((val) => (val === "" ? undefined : val), z.string().startsWith("re_").optional()),

	// "From" address: must be on a domain verified in Resend. While testing,
	// "My Dubai Broker <onboarding@resend.dev>" (delivers only to the Resend
	// account's own address).
	EMAIL_FROM: z.string().default("My Dubai Broker <noreply@mydubaibroker.com>"),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
	console.error("\n❌ Invalid or missing environment variables:\n");
	result.error.issues.forEach((issue) => {
		console.error(`- ${issue.path.join(".")}: ${issue.message}`);
	});
	console.error("\n💡 Fix your .env file before starting the server.\n");
	process.exit(1);
}

export const env = result.data;
