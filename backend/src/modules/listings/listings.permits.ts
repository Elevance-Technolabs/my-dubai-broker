import {
	ApprovalStatus,
	CompanyCategory,
	PermitStatus,
	type Prisma,
	PublicationStatus,
	UploadStatus,
} from "../../../generated/prisma/client.js";
import { logFailure } from "../../lib/logger.js";
import { notify } from "../../lib/notify.js";
import { createPresignedGetUrl } from "../../lib/r2.js";
import { isPlatformStaff } from "../../middleware/permissions.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { Requester } from "../../utils/request.js";
import { DAY_MS, HOUR_MS } from "../../utils/time.js";
import { activeCompanyOwnerIds, activeUserId, staffFor } from "../users/users.repository.js";

/**
 * Real Estate permits. A Real Estate listing is created with its permit
 * (number, PDF, end date) and is live only while that permit is in date:
 *
 * - Reminders go out 7, 5, 3, 2 and 1 days before it ends, to the super
 *   admins, the company owner, the listing's creator and its reviewer.
 * - When it ends, the listing is taken off the website.
 * - A renewal (new number, PDF, end date) waits for the listing's reviewer or
 *   a super admin. Until then the current permit stays in force; once it is
 *   approved it replaces the current one and a listing taken down for an
 *   expired permit goes live again. While a renewal waits, reminders stop.
 *
 * The permit is never shown on the public website.
 */

/** Dubai is UTC+4 all year (no daylight saving). */
const DUBAI_OFFSET_MS = 4 * HOUR_MS;
const REMINDER_DAYS = [1, 2, 3, 5, 7];
const PDF = "application/pdf";
/** Status history entries the system makes on its own carry this actor. */
const SYSTEM_ACTOR = "system";

export type PermitInput = {
	number: string;
	documentUploadId: string;
	expiresOn: string;
};

// ─── Dates (permits end on a Dubai calendar day) ─────────────

/** Today's date in Dubai, as a UTC-midnight Date (how a @db.Date is read back). */
export const dubaiToday = (now = Date.now()) => {
	const d = new Date(now + DUBAI_OFFSET_MS);
	return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

/** The moment a permit stops being valid: the end of its last day, Dubai time. */
export const permitEndsAt = (expiresOn: Date) => new Date(expiresOn.getTime() + DAY_MS - DUBAI_OFFSET_MS - 1);

/** Whole days left until the permit's last day (0 = it ends today). */
const daysLeft = (expiresOn: Date, now = Date.now()) =>
	Math.round((expiresOn.getTime() - dubaiToday(now).getTime()) / DAY_MS);

const isInDate = (expiresOn: Date, now = Date.now()) => daysLeft(expiresOn, now) >= 0;

const formatDay = (d: Date) =>
	d.toLocaleDateString("en-GB", {
		day: "numeric",
		month: "long",
		year: "numeric",
		timeZone: "UTC",
	});

/** Reads "YYYY-MM-DD" as a date that is still in the future. */
const parseExpiry = (value: string) => {
	const date = new Date(`${value}T00:00:00.000Z`);
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime())) {
		throw new AppError("Enter the permit end date.", 400);
	}
	if (daysLeft(date) < 1) throw new AppError("The permit end date must be in the future.", 400);
	return date;
};

const cleanNumber = (value: string) => {
	const number = value?.trim();
	if (!number) throw new AppError("Enter the permit number.", 400);
	return number;
};

/** The permit PDF must be the requester's own pending upload made for a permit. */
const assertPermitDocument = async (userId: string, uploadId: string) => {
	const upload = await prisma.upload.findFirst({
		where: { id: uploadId, userId },
		select: { key: true, contentType: true, status: true },
	});
	if (!upload || upload.status !== UploadStatus.PENDING) throw new AppError("Upload the permit document again.", 400);
	if (upload.contentType !== PDF || !upload.key.includes("/permits/")) {
		throw new AppError("The permit document must be a PDF.", 400);
	}
};

/** Checks a new listing's permit before anything is saved. */
export const preparePermit = async (userId: string, input: PermitInput | undefined) => {
	if (!input)
		throw new AppError(
			"A Real Estate listing needs its permit: the permit number, the permit PDF and its end date.",
			400,
		);
	const permit = {
		number: cleanNumber(input.number),
		documentUploadId: input.documentUploadId,
		expiresOn: parseExpiry(input.expiresOn),
	};
	await assertPermitDocument(userId, permit.documentUploadId);
	return permit;
};

// ─── Notifications ───────────────────────────────────────────

const keyPrefix = (listingId: string) => `permit:${listingId}:`;

/** Closes open permit alerts for a listing (all of them, or those for one permit). */
const resolvePermitAlerts = (listingId: string, permitId?: string) =>
	prisma.notification.updateMany({
		where: {
			dedupeKey: {
				startsWith: `${keyPrefix(listingId)}${permitId ? `${permitId}:` : ""}`,
			},
			resolvedAt: null,
		},
		data: { resolvedAt: new Date() },
	});

/** Raises an alert only if it was never raised before (any status, anyone). */
const notifyOnce = async (dedupeKey: string, send: () => Promise<void>) => {
	const sent = await prisma.notification.findFirst({
		where: { dedupeKey },
		select: { id: true },
	});
	if (!sent) await send();
};

type ListingForPermit = {
	id: string;
	title: string;
	companyId: string;
	creatorId: string;
	assignedReviewerId: string | null;
};

/** The company side: active owners and the listing's creator. */
const companyPeople = async (listing: ListingForPermit) => {
	const [owners, creator] = await Promise.all([
		activeCompanyOwnerIds(listing.companyId),
		activeUserId(listing.creatorId),
	]);
	return [...owners, creator];
};

const companyLink = (listingId: string) => `/listings/${listingId}`;
const staffLink = (listingId: string) => `/admin/listings?listing=${listingId}`;
const reviewLink = (listingId: string) => `/admin/listing-approvals?listing=${listingId}`;

// ─── Reading ─────────────────────────────────────────────────

const permitView = async (p: {
	id: string;
	number: string;
	documentKey: string;
	expiresOn: Date;
	status: PermitStatus;
	createdAt: Date;
	reviewedAt: Date | null;
	rejectionReason: string | null;
}) => ({
	id: p.id,
	number: p.number,
	expiresOn: p.expiresOn.toISOString().slice(0, 10),
	status: p.status,
	expired: !isInDate(p.expiresOn),
	daysLeft: daysLeft(p.expiresOn),
	submittedAt: p.createdAt,
	reviewedAt: p.reviewedAt,
	rejectionReason: p.rejectionReason,
	documentUrl: await createPresignedGetUrl(p.documentKey),
});

/**
 * A listing's permit for its company and platform staff: the current one, a
 * renewal waiting for review, and the last renewal that was turned down.
 */
export const getListingPermits = async (listingId: string, requester: Requester) => {
	const listing = await prisma.listing.findUnique({
		where: { id: listingId },
		select: { companyId: true, category: true },
	});
	if (!listing) throw new AppError("Listing not found", 404);
	if (!isPlatformStaff(requester.role) && requester.companyId !== listing.companyId) {
		throw new AppError("You do not have permission to view this listing", 403);
	}
	if (listing.category !== CompanyCategory.REAL_ESTATE)
		return { required: false, current: null, pending: null, rejected: null };

	const permits = await prisma.listingPermit.findMany({
		where: { listingId },
		orderBy: { createdAt: "desc" },
	});
	const current = permits.find((p) => p.status === PermitStatus.ACTIVE);
	const pending = permits.find((p) => p.status === PermitStatus.PENDING);
	// A rejection only matters until something newer was sent.
	const rejected = permits[0]?.status === PermitStatus.REJECTED ? permits[0] : undefined;
	return {
		required: true,
		current: current ? await permitView(current) : null,
		pending: pending ? await permitView(pending) : null,
		rejected: rejected ? await permitView(rejected) : null,
	};
};

// ─── Changing ────────────────────────────────────────────────

/**
 * Makes a permit the listing's current one (inside the caller's transaction):
 * the previous one is kept as history, the listing's expiry follows the new
 * end date, and a listing taken down because its permit ended goes live again.
 * Returns true when the listing went live again.
 */
export const activatePermit = async (
	tx: Prisma.TransactionClient,
	listing: {
		id: string;
		companyId: string;
		approvalStatus: ApprovalStatus;
		publicationStatus: PublicationStatus;
	},
	permit: { id: string; expiresOn: Date },
	actorId: string,
) => {
	const now = new Date();
	await tx.listingPermit.updateMany({
		where: {
			listingId: listing.id,
			status: PermitStatus.ACTIVE,
			id: { not: permit.id },
		},
		data: { status: PermitStatus.SUPERSEDED },
	});
	await tx.listingPermit.update({
		where: { id: permit.id },
		data: {
			status: PermitStatus.ACTIVE,
			reviewedById: actorId,
			reviewedAt: now,
		},
	});
	const restore =
		listing.approvalStatus === ApprovalStatus.APPROVED && listing.publicationStatus === PublicationStatus.EXPIRED;
	await tx.listing.update({
		where: { id: listing.id },
		data: {
			expiresAt: permitEndsAt(permit.expiresOn),
			...(restore ? { publicationStatus: PublicationStatus.LIVE } : {}),
		},
	});
	if (restore) {
		await tx.statusHistory.create({
			data: {
				entityType: "listing",
				entityId: listing.id,
				listingId: listing.id,
				fromStatus: PublicationStatus.EXPIRED,
				toStatus: PublicationStatus.LIVE,
				actorId,
				reason: "Live again: renewed permit approved",
			},
		});
	}
	return restore;
};

/**
 * Before a Real Estate listing is approved: its permit must be in date. A
 * permit still waiting for review (a new listing's) is approved with it.
 */
export const permitForApproval = async (tx: Prisma.TransactionClient, listingId: string) => {
	const permits = await tx.listingPermit.findMany({
		where: {
			listingId,
			status: { in: [PermitStatus.ACTIVE, PermitStatus.PENDING] },
		},
		orderBy: { createdAt: "desc" },
	});
	const pending = permits.find((p) => p.status === PermitStatus.PENDING && isInDate(p.expiresOn));
	const active = permits.find((p) => p.status === PermitStatus.ACTIVE && isInDate(p.expiresOn));
	const permit = pending ?? active;
	if (!permit) {
		throw new AppError(
			permits.length
				? "This listing's permit has expired: a renewed permit must be uploaded and approved first."
				: "This listing has no permit: its permit must be uploaded first.",
			400,
		);
	}
	return permit;
};

const loadListing = async (listingId: string) => {
	const listing = await prisma.listing.findUnique({
		where: { id: listingId },
		select: {
			id: true,
			title: true,
			category: true,
			companyId: true,
			creatorId: true,
			assignedReviewerId: true,
			approvalStatus: true,
			publicationStatus: true,
			company: { select: { name: true } },
		},
	});
	if (!listing) throw new AppError("Listing not found", 404);
	if (listing.publicationStatus === PublicationStatus.DELETED) {
		throw new AppError("This listing has been deleted and can no longer be changed.", 400);
	}
	if (listing.category !== CompanyCategory.REAL_ESTATE)
		throw new AppError("Only Real Estate listings have a permit.", 400);
	return listing;
};

/**
 * The company sends a new permit (a renewal, or a corrected one). It waits for
 * review; the current permit stays in force until it is approved. A newer
 * submission replaces one still waiting.
 */
export const submitPermit = async (listingId: string, requester: Requester, input: PermitInput) => {
	const listing = await loadListing(listingId);
	if (isPlatformStaff(requester.role) || requester.companyId !== listing.companyId) {
		throw new AppError("You do not have permission to update this listing", 403);
	}
	const number = cleanNumber(input.number);
	const expiresOn = parseExpiry(input.expiresOn);
	await assertPermitDocument(requester.userId, input.documentUploadId);

	const permit = await prisma.$transaction(async (tx) => {
		const claimed = await tx.upload.updateMany({
			where: {
				id: input.documentUploadId,
				userId: requester.userId,
				status: UploadStatus.PENDING,
			},
			data: { status: UploadStatus.ATTACHED },
		});
		if (claimed.count !== 1) throw new AppError("Upload the permit document again.", 409);
		const upload = await tx.upload.findUniqueOrThrow({
			where: { id: input.documentUploadId },
			select: { key: true },
		});

		await tx.listingPermit.updateMany({
			where: { listingId, status: PermitStatus.PENDING },
			data: { status: PermitStatus.SUPERSEDED },
		});
		const created = await tx.listingPermit.create({
			data: {
				listingId,
				number,
				documentKey: upload.key,
				expiresOn,
				submittedById: requester.userId,
			},
		});
		await tx.auditLog.create({
			data: {
				actorId: requester.userId,
				companyId: listing.companyId,
				action: "listing.permit_submitted",
				entityType: "listing",
				entityId: listingId,
				newValue: { permitNumber: number, expiresOn: input.expiresOn },
			},
		});
		return created;
	});

	// Reminders stop while the renewal waits; staff hear about it once.
	await resolvePermitAlerts(listingId);
	await notify({
		userIds: await staffFor(listing.assignedReviewerId),
		type: "permit_submitted",
		title: "Permit to review",
		body: `${listing.company.name} uploaded a new permit (${number}, valid until ${formatDay(expiresOn)}) for "${listing.title}". Please review it.`,
		actionUrl: reviewLink(listingId),
		priority: "MEDIUM",
		dedupeKey: `${keyPrefix(listingId)}review`,
	}).catch(logFailure("Permit notification failed"));

	return { id: permit.id };
};

const loadPendingPermit = async (listingId: string) => {
	const permit = await prisma.listingPermit.findFirst({
		where: { listingId, status: PermitStatus.PENDING },
		orderBy: { createdAt: "desc" },
	});
	if (!permit) throw new AppError("This listing has no permit waiting for review.", 400);
	return permit;
};

/** The reviewer (or a super admin) accepts the permit waiting for review. */
export const approvePermit = async (listingId: string, actorId: string) => {
	const listing = await loadListing(listingId);
	const permit = await loadPendingPermit(listingId);
	if (!isInDate(permit.expiresOn)) {
		throw new AppError("This permit has already ended. Ask the company to upload a permit that is still valid.", 400);
	}

	const restored = await prisma.$transaction(async (tx) => {
		const live = await activatePermit(tx, listing, permit, actorId);
		await tx.auditLog.create({
			data: {
				actorId,
				companyId: listing.companyId,
				action: "listing.permit_approved",
				entityType: "listing",
				entityId: listingId,
				newValue: {
					permitNumber: permit.number,
					expiresOn: permit.expiresOn.toISOString().slice(0, 10),
					...(live ? { publicationStatus: "LIVE" } : {}),
				},
			},
		});
		return live;
	});

	await resolvePermitAlerts(listingId);
	await notify({
		userIds: await companyPeople(listing),
		type: "permit_approved",
		title: "Permit approved",
		body: `The permit ${permit.number} for "${listing.title}" was approved. It is valid until ${formatDay(permit.expiresOn)}.${restored ? " The listing is live again." : ""}`,
		actionUrl: companyLink(listingId),
		priority: "LOW",
	}).catch(logFailure("Permit notification failed"));
};

/** The reviewer (or a super admin) turns down the permit waiting for review. */
export const rejectPermit = async (listingId: string, actorId: string, reason: string) => {
	const why = reason?.trim();
	if (!why || why.length < 3) throw new AppError("Give the company a reason (at least 3 characters).", 400);
	const listing = await loadListing(listingId);
	const permit = await loadPendingPermit(listingId);

	await prisma.$transaction([
		prisma.listingPermit.update({
			where: { id: permit.id },
			data: {
				status: PermitStatus.REJECTED,
				reviewedById: actorId,
				reviewedAt: new Date(),
				rejectionReason: why,
			},
		}),
		prisma.auditLog.create({
			data: {
				actorId,
				companyId: listing.companyId,
				action: "listing.permit_rejected",
				entityType: "listing",
				entityId: listingId,
				previousValue: { permitNumber: permit.number },
				reason: why,
			},
		}),
	]);

	await resolvePermitAlerts(listingId);
	await notify({
		userIds: await companyPeople(listing),
		type: "permit_rejected",
		title: "Permit not approved",
		body: `The permit ${permit.number} you uploaded for "${listing.title}" was not approved. Reason: ${why}`,
		actionUrl: companyLink(listingId),
		priority: "HIGH",
	}).catch(logFailure("Permit notification failed"));
};

// ─── Background check: reminders and expiry ──────────────────

/**
 * Runs with the other alert checks. Sends each reminder once (the latest one
 * reached, so a missed run never sends a burst), and takes listings whose
 * permit has ended off the website.
 */
export const checkPermits = async (admins: string[], now = Date.now()) => {
	const today = dubaiToday(now);
	const permits = await prisma.listingPermit.findMany({
		where: {
			status: PermitStatus.ACTIVE,
			expiresOn: {
				lte: new Date(today.getTime() + Math.max(...REMINDER_DAYS) * DAY_MS),
			},
			listing: { publicationStatus: { not: PublicationStatus.DELETED } },
		},
		select: {
			id: true,
			number: true,
			expiresOn: true,
			listing: {
				select: {
					id: true,
					title: true,
					companyId: true,
					creatorId: true,
					assignedReviewerId: true,
					publicationStatus: true,
					company: { select: { name: true } },
					permits: {
						where: { status: PermitStatus.PENDING },
						select: { id: true },
					},
				},
			},
		},
	});

	for (const permit of permits) {
		const listing = permit.listing;
		const left = daysLeft(permit.expiresOn, now);
		const renewalWaiting = listing.permits.length > 0;
		const staff = [...admins, listing.assignedReviewerId];

		if (left < 0) {
			const wasLive =
				listing.publicationStatus === PublicationStatus.LIVE || listing.publicationStatus === PublicationStatus.EXPIRED;
			if (listing.publicationStatus === PublicationStatus.LIVE) {
				// Only a listing that is still live is taken down (one update wins).
				const { count } = await prisma.listing.updateMany({
					where: { id: listing.id, publicationStatus: PublicationStatus.LIVE },
					data: { publicationStatus: PublicationStatus.EXPIRED },
				});
				if (count) {
					await prisma.statusHistory.create({
						data: {
							entityType: "listing",
							entityId: listing.id,
							listingId: listing.id,
							fromStatus: PublicationStatus.LIVE,
							toStatus: PublicationStatus.EXPIRED,
							actorId: SYSTEM_ACTOR,
							reason: `Permit ${permit.number} ended on ${formatDay(permit.expiresOn)}`,
						},
					});
				}
			}
			await notifyOnce(`${keyPrefix(listing.id)}${permit.id}:expired`, async () => {
				await resolvePermitAlerts(listing.id, permit.id);
				const base = {
					type: "permit_expired",
					title: "Permit expired",
					priority: "HIGH" as const,
					dedupeKey: `${keyPrefix(listing.id)}${permit.id}:expired`,
				};
				const status = !wasLive
					? "Upload a renewed permit before the listing is published again."
					: renewalWaiting
						? "The listing is off the website until the renewed permit waiting for review is approved."
						: "The listing is off the website until a renewed permit is uploaded and approved.";
				await notify({
					...base,
					userIds: await companyPeople(listing),
					body: `The permit ${permit.number} for "${listing.title}" ended on ${formatDay(permit.expiresOn)}. ${status}`,
					actionUrl: companyLink(listing.id),
				});
				await notify({
					...base,
					userIds: staff,
					body: `The permit ${permit.number} for "${listing.title}" (${listing.company.name}) ended on ${formatDay(permit.expiresOn)}. ${status}`,
					actionUrl: staffLink(listing.id),
				});
			});
			continue;
		}

		// A renewal is with the reviewer: no more reminders.
		if (renewalWaiting) continue;
		const step = REMINDER_DAYS.find((d) => d >= Math.max(left, 1));
		if (!step) continue;
		const key = `${keyPrefix(listing.id)}${permit.id}:${step}d`;
		await notifyOnce(key, async () => {
			// The newest reminder replaces the earlier ones.
			await resolvePermitAlerts(listing.id, permit.id);
			const when = left === 0 ? "today" : `in ${left} day${left === 1 ? "" : "s"}`;
			const base = {
				type: "permit_expiring",
				title:
					left === 0 ? "Your permit expires today" : `Your permit is expiring in ${left} day${left === 1 ? "" : "s"}`,
				priority: (left <= 2 ? "HIGH" : "MEDIUM") as "HIGH" | "MEDIUM",
				dedupeKey: key,
			};
			await notify({
				...base,
				userIds: await companyPeople(listing),
				body: `The permit ${permit.number} for "${listing.title}" ends ${when} (${formatDay(permit.expiresOn)}). Upload the renewed permit so the listing stays live.`,
				actionUrl: companyLink(listing.id),
			});
			await notify({
				...base,
				title: left === 0 ? "Permit expires today" : `Permit expiring in ${left} day${left === 1 ? "" : "s"}`,
				userIds: staff,
				body: `The permit ${permit.number} for "${listing.title}" (${listing.company.name}) ends ${when} (${formatDay(permit.expiresOn)}).`,
				actionUrl: staffLink(listing.id),
			});
		});
	}
};
