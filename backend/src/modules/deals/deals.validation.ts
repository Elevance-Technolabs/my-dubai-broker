import { z } from "zod";
import { DAY_MS } from "../../utils/time.js";

const evidenceItem = z.object({
	uploadId: z.string().uuid("Upload the file again"),
	name: z.string().trim().min(1).max(200),
});

const claimFields = {
	dealType: z.enum(["SALE", "RENTAL", "CHARTER"], "Choose sale, rental or charter"),
	value: z.coerce
		.number({ error: "Enter the transaction value" })
		.positive("The transaction value must be more than 0")
		.max(10_000_000_000, "Check the transaction value"),
	currency: z.enum(["AED", "USD", "EUR", "GBP", "SAR", "QAR"]).default("AED"),
	transactionDate: z.coerce
		.date({ error: "Choose the transaction date" })
		.refine((d) => d.getTime() <= Date.now() + DAY_MS, "The transaction date cannot be in the future"),
	notes: z.string().trim().max(2000, "Keep the notes under 2,000 characters").optional(),
};

export const submitClaimSchema = z.object({
	leadId: z.string().min(1),
	...claimFields,
	evidence: z.array(evidenceItem).min(1, "Add at least one evidence file").max(10, "Add at most 10 files"),
});

export const updateClaimSchema = z.object({
	...claimFields,
	evidence: z.array(evidenceItem).max(10, "Add at most 10 files").default([]),
});

export const decideClaimSchema = z
	.object({
		decision: z.enum(["APPROVED", "REJECTED", "MORE_INFO_REQUIRED"]),
		reason: z.string().trim().max(2000, "Keep the reason under 2,000 characters").optional(),
	})
	.refine((d) => d.decision === "APPROVED" || !!d.reason?.trim(), {
		message: "Give the company a reason",
		path: ["reason"],
	});
