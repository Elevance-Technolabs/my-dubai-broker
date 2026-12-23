import { z } from "zod";

const TRACKED_EVENTS = [
	"IMPRESSION",
	"LISTING_VIEW",
	"PHONE_REVEAL",
	"CALL_CLICK",
	"WHATSAPP_CLICK",
	"EMAIL_CLICK",
	"FAVOURITE",
	"SHARE",
] as const;

export const trackEventsSchema = z.object({
	events: z
		.array(
			z.object({
				listingId: z.string().min(1).max(64),
				eventType: z.enum(TRACKED_EVENTS),
				sessionRef: z.string().max(64).optional(),
				sourcePage: z.string().max(300).optional(),
				searchQuery: z.string().max(200).optional(),
			}),
		)
		.min(1, "At least one event is required")
		.max(50, "Send at most 50 events at a time"),
});

export type TrackedEvent = z.infer<typeof trackEventsSchema>["events"][number];
