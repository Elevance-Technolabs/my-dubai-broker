import { isPlatformStaff } from "../../middleware/permissions.js";
import { prisma } from "../../prisma/client.js";
import type { SessionUser } from "../../types/session.js";
import { MINUTE_MS } from "../../utils/time.js";
import type { TrackedEvent } from "./events.validation.js";

const DEDUPE_WINDOW_MS = 30 * MINUTE_MS;

/** The same visitor doing the same thing again within the window (impressions always count). */
const isRepeat = async (event: TrackedEvent, since: Date) => {
	if (!event.sessionRef || event.eventType === "IMPRESSION") return false;
	const earlier = await prisma.performanceEvent.findFirst({
		where: {
			listingId: event.listingId,
			eventType: event.eventType,
			sessionRef: event.sessionRef,
			createdAt: { gte: since },
		},
		select: { id: true },
	});
	return !!earlier;
};

/** Stores website events for live listings and returns how many were recorded. */
export const recordEvents = async (events: TrackedEvent[], viewer: SessionUser | null) => {
	const listings = await prisma.listing.findMany({
		where: {
			id: { in: [...new Set(events.map((event) => event.listingId))] },
			approvalStatus: "APPROVED",
			publicationStatus: "LIVE",
		},
		select: { id: true, companyId: true },
	});
	const companyOf = new Map(listings.map((listing) => [listing.id, listing.companyId]));
	const since = new Date(Date.now() - DEDUPE_WINDOW_MS);

	let recorded = 0;
	for (const event of events) {
		const companyId = companyOf.get(event.listingId);
		if (!companyId || (await isRepeat(event, since))) continue;

		await prisma.performanceEvent.create({
			data: {
				...event,
				companyId,
				isAuthenticated: !!viewer,
				isStaff: isPlatformStaff(viewer?.role) || viewer?.companyId === companyId,
			},
		});
		recorded++;
	}
	return recorded;
};
