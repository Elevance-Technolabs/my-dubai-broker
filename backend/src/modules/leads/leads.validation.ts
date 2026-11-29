import { z } from "zod";

export const createLeadSchema = z
	.object({
		listingId: z.string().min(1, "Listing is required"),
		customerName: z.string().min(1, "Please enter your name"),
		customerPhone: z.string().optional(),
		customerEmail: z.string().email("Enter a valid email address").optional(),
		customerCountry: z.string().optional(),
		preferredContact: z
			.enum(["call", "whatsapp", "email"], "Choose call, WhatsApp or email")
			.optional(),
		consentRecorded: z.boolean().optional(),
		message: z.string().optional(),
		sourcePage: z.string().optional(),
		sourceForm: z.string().optional(),
		utmSource: z.string().optional(),
		utmMedium: z.string().optional(),
		utmCampaign: z.string().optional(),
		utmContent: z.string().optional(),
		budget: z
			.number("Budget must be a number")
			.positive("Budget must be greater than 0")
			.optional(),
		timeframe: z.string().optional(),
		intent: z
			.enum(["buy", "rent", "invest", "charter"], "Choose a valid enquiry type")
			.optional(),
	})
	.refine((data) => data.customerPhone || data.customerEmail, {
		message: "Provide at least a phone number or an email address",
		path: ["customerPhone"],
	});

export const getLeadsQuerySchema = z.object({
	page: z
		.string()
		.optional()
		.transform((v) => (v ? Number(v) : 1)),
	limit: z
		.string()
		.optional()
		.transform((v) => (v ? Number(v) : 20)),
	stage: z
		.enum([
			"NEW",
			"CONTACTED",
			"QUALIFIED",
			"APPOINTMENT",
			"NEGOTIATION",
			"WON",
			"LOST",
		])
		.optional(),
	assignedToId: z.string().optional(),
});

export const updateLeadStageSchema = z.object({
	stage: z.enum([
		"NEW",
		"CONTACTED",
		"QUALIFIED",
		"APPOINTMENT",
		"NEGOTIATION",
		"WON",
		"LOST",
	]),
	note: z.string().trim().max(1000, "Keep the note under 1,000 characters").optional(),
	// How the customer was reached, logged together with the stage change.
	contact: z
		.object({
			type: z.enum(["CALL", "WHATSAPP", "EMAIL", "MEETING"], "Choose how you contacted the customer"),
			note: z.string().trim().max(1000, "Keep the note under 1,000 characters").optional(),
		})
		.optional(),
});

export const addLeadActivitySchema = z.object({
	type: z.enum(["CALL", "WHATSAPP", "EMAIL", "MEETING", "NOTE"], "Choose how you contacted the customer"),
	note: z.string().trim().max(2000, "Keep the note under 2,000 characters").optional(),
});

const followUpDate = z.coerce
	.date({ error: "Choose a valid date and time" })
	.refine((d) => d.getTime() > Date.now() - 5 * 60 * 1000, "Choose a time in the future")
	.refine((d) => d.getTime() < Date.now() + 366 * 24 * 60 * 60 * 1000, "Choose a date within the next year");

export const scheduleFollowUpSchema = z.object({
	scheduledAt: followUpDate,
	note: z.string().trim().max(1000, "Keep the note under 1,000 characters").optional(),
});

export const updateFollowUpSchema = z.object({
	action: z.enum(["complete", "reschedule", "cancel"]),
	scheduledAt: followUpDate.optional(),
	note: z.string().trim().max(1000, "Keep the note under 1,000 characters").optional(),
});

export const assignLeadSchema = z.object({
	assigneeId: z.string().min(1, "Please choose who to assign this lead to"),
});
