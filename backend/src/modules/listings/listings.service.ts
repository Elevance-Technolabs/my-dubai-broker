import slug from "slug";
import { ApprovalStatus, CompanyCategory, Prisma, PublicationStatus } from "../../../generated/prisma/client.js";
import { logFailure } from "../../lib/logger.js";
import { isPlatformStaff } from "../../middleware/permissions.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { Requester } from "../../utils/request.js";
import {
	assertPhotoCount,
	orderPhotoKeys,
	withAttachedUploads,
	withMergedListingPhotos,
} from "../uploads/uploads.service.js";
import { MAX_LISTING_PHOTOS, MIN_LISTING_PHOTOS } from "../uploads/uploads.validation.js";
import { listingAuditDiff, pendingAuditDiff } from "./listings.auditDiff.js";
import {
	assertAssetTypeFits,
	attachCategoryDetails,
	cleanCategoryDetails,
	upsertCategoryDetails,
} from "./listings.details.js";
import { mapToListing } from "./listings.mapper.js";
import { notifyReviewers } from "./listings.notifications.js";
import { preparePermit } from "./listings.permits.js";
import { generatePublicRef, isPublicRefClash } from "./listings.reference.js";
import { assertNotDeleted, listingIncludes, PRICE_FIELDS } from "./listings.shared.js";
import type { CreateListingData, PendingChanges, UpdateListingData } from "./listings.types.js";

export const createListing = async (userId: string, data: CreateListingData) => {
	// Verify the user belongs to a company
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: {
			companyId: true,
			company: { select: { id: true, status: true, category: true } },
		},
	});

	if (!user?.companyId || !user.company) {
		throw new AppError("You must belong to an approved company to create listings.", 403);
	}

	if (user.company.status !== "APPROVED") {
		throw new AppError("Your company must be approved before you can create listings.", 403);
	}

	if (data.category !== user.company.category) {
		throw new AppError("Your company can only list in the category it registered for.", 403);
	}

	const companyId = user.companyId;
	assertAssetTypeFits(data.category, data.assetType);
	assertPhotoCount(data.photoUploadIds?.length ?? 0, {
		min: MIN_LISTING_PHOTOS,
		max: MAX_LISTING_PHOTOS,
	});
	const details = data.details ? cleanCategoryDetails(data.category, data.details) : undefined;
	const isRealEstate = data.category === CompanyCategory.REAL_ESTATE;
	if (!isRealEstate && data.permit) throw new AppError("Only Real Estate listings have a permit.", 400);
	const permit = isRealEstate ? await preparePermit(userId, data.permit) : null;
	// The permit PDF is claimed with the photos, so a failed save releases both.
	const uploadIds = permit ? [...(data.photoUploadIds ?? []), permit.documentUploadId] : data.photoUploadIds;

	const create = () =>
		withAttachedUploads(userId, uploadIds, async (tx, uploadKeys) => {
			const photoKeys = permit ? uploadKeys.slice(0, -1) : uploadKeys;
			const permitKey = permit ? uploadKeys.at(-1) : undefined;
			const safeSlug = slug(data.title);
			const publicRef = await generatePublicRef(tx, data.category);

			const listingData: Prisma.ListingCreateInput = {
				title: data.title,
				slug: `${safeSlug}-${Date.now()}`,
				publicRef,
				description: data.description,
				category: data.category,
				assetType: data.assetType,
				offeringType: data.offeringType,
				currency: data.currency ?? "AED",
				priceOnRequest: data.priceOnRequest ?? false,
				negotiable: data.negotiable ?? false,
				photoUrls: orderPhotoKeys(data.photoOrder, [], data.photoUploadIds ?? [], photoKeys),
				videoUrl: data.videoUrl,
				vrTourUrl: data.vrTourUrl,
				country: data.country,
				city: data.city,
				area: data.area,
				address: data.address,
				hideExactLocation: data.hideExactLocation ?? false,
				latitude: data.latitude,
				longitude: data.longitude,
				operatingBase: data.operatingBase,
				primaryName: data.primaryName,
				primaryEmail: data.primaryEmail,
				primaryPhone: data.primaryPhone,
				showPrimaryPhone: data.showPrimaryPhone ?? false,
				// Real Estate has its permit instead (listing_permits).
				licenseNumber: isRealEstate ? null : data.licenseNumber,
				internalReferenceCode: data.internalReferenceCode,
				approvalStatus: ApprovalStatus.DRAFT,
				publicationStatus: PublicationStatus.UNPUBLISHED,
				company: { connect: { id: companyId } },
				creator: { connect: { id: userId } },
			};

			// Set pricing fields
			if (data.salePrice != null) listingData.salePrice = new Prisma.Decimal(data.salePrice);
			if (data.annualRent != null) listingData.annualRent = new Prisma.Decimal(data.annualRent);
			if (data.monthlyRent != null) listingData.monthlyRent = new Prisma.Decimal(data.monthlyRent);
			if (data.dailyRate != null) listingData.dailyRate = new Prisma.Decimal(data.dailyRate);
			if (data.charterRate != null) listingData.charterRate = new Prisma.Decimal(data.charterRate);

			// Create listing
			const listing = await tx.listing.create({
				data: listingData,
				include: listingIncludes,
			});

			// Attach category-specific sub-record if details were provided
			if (details && Object.keys(details).length > 0) {
				await attachCategoryDetails(tx, listing.id, data.category, details);
			}

			// Reviewed together with the listing.
			if (permit && permitKey) {
				await tx.listingPermit.create({
					data: {
						listingId: listing.id,
						number: permit.number,
						documentKey: permitKey,
						expiresOn: permit.expiresOn,
						submittedById: userId,
					},
				});
			}

			// Record status history
			await tx.statusHistory.create({
				data: {
					entityType: "listing",
					entityId: listing.id,
					listingId: listing.id,
					fromStatus: "",
					toStatus: ApprovalStatus.DRAFT,
					actorId: userId,
					reason: "Listing created",
				},
			});

			// Read it back so the response includes the category details just added.
			const saved = await tx.listing.findUniqueOrThrow({
				where: { id: listing.id },
				include: listingIncludes,
			});
			return mapToListing(saved);
		});

	try {
		return await create();
	} catch (error) {
		// Two listings created at the same moment can pick the same reference;
		// the transaction rolled back, so try once more with the next number.
		if (isPublicRefClash(error)) return create();
		throw error;
	}
};

/**
 * Turns an update request into the listing columns it changes (photos and
 * category details are handled by the caller).
 */
export const buildListingUpdate = (category: CompanyCategory, data: UpdateListingData): Prisma.ListingUpdateInput => {
	const listingData: Prisma.ListingUpdateInput = {};
	if (data.title !== undefined) {
		listingData.title = data.title;
		listingData.slug = `${slug(data.title)}-${Date.now()}`;
	}
	if (data.description !== undefined) listingData.description = data.description;
	if (data.assetType !== undefined) {
		assertAssetTypeFits(category, data.assetType);
		listingData.assetType = data.assetType;
	}
	if (data.offeringType !== undefined) listingData.offeringType = data.offeringType;
	if (data.currency !== undefined) listingData.currency = data.currency;
	if (data.priceOnRequest !== undefined) listingData.priceOnRequest = data.priceOnRequest;
	if (data.negotiable !== undefined) listingData.negotiable = data.negotiable;
	// A listing has one active price. When an update supplies any price
	// field, clear the others so e.g. a sale→charter switch doesn't leave
	// the old salePrice behind (it would win in every price display).
	if (PRICE_FIELDS.some((f) => data[f] != null)) {
		for (const f of PRICE_FIELDS) {
			listingData[f] = data[f] != null ? new Prisma.Decimal(data[f]) : null;
		}
	}
	if (data.country !== undefined) listingData.country = data.country;
	if (data.city !== undefined) listingData.city = data.city;
	if (data.area !== undefined) listingData.area = data.area;
	if (data.address !== undefined) listingData.address = data.address;
	if (data.hideExactLocation !== undefined) listingData.hideExactLocation = data.hideExactLocation;
	if (data.latitude !== undefined) listingData.latitude = data.latitude;
	if (data.longitude !== undefined) listingData.longitude = data.longitude;
	if (data.operatingBase !== undefined) listingData.operatingBase = data.operatingBase;
	if (data.primaryName !== undefined) listingData.primaryName = data.primaryName;
	if (data.primaryEmail !== undefined) listingData.primaryEmail = data.primaryEmail;
	if (data.primaryPhone !== undefined) listingData.primaryPhone = data.primaryPhone;
	if (data.showPrimaryPhone !== undefined) listingData.showPrimaryPhone = data.showPrimaryPhone;
	if (data.videoUrl !== undefined) listingData.videoUrl = data.videoUrl;
	if (data.vrTourUrl !== undefined) listingData.vrTourUrl = data.vrTourUrl;
	// Real Estate has its permit instead (changed through the permit routes).
	if (data.licenseNumber !== undefined && category !== CompanyCategory.REAL_ESTATE)
		listingData.licenseNumber = data.licenseNumber;
	if (data.internalReferenceCode !== undefined) listingData.internalReferenceCode = data.internalReferenceCode;
	return listingData;
};

/**
 * Edits a listing. Changes to an approved listing made by its company don't
 * go live straight away: they are held as pending changes for a reviewer,
 * and the live version stays as it is until they are approved. Anything not
 * yet approved (drafts, changes required, under review) is edited directly.
 */
export const updateListing = async (id: string, data: UpdateListingData, requester: Requester) => {
	const existing = await prisma.listing.findUnique({
		where: { id },
		select: {
			id: true,
			title: true,
			companyId: true,
			category: true,
			photoUrls: true,
			publicationStatus: true,
			approvalStatus: true,
			assignedReviewerId: true,
			pendingChanges: true,
		},
	});
	if (!existing) throw new AppError("Listing not found", 404);
	assertNotDeleted(existing);

	if (requester.role !== "super_admin" && requester.companyId !== existing.companyId) {
		throw new AppError("You do not have permission to update this listing", 403);
	}
	// Real Estate has a permit instead of a licence number (changed through the permit routes).
	if (existing.category === CompanyCategory.REAL_ESTATE) {
		const { licenseNumber: _licence, ...rest } = data;
		data = rest;
	}

	const holdForReview = existing.approvalStatus === ApprovalStatus.APPROVED && !isPlatformStaff(requester.role);
	if (holdForReview) buildListingUpdate(existing.category, data); // validate now, apply on approval
	// The listing as it was, for the audit record of what changed.
	const before = await prisma.listing.findUniqueOrThrow({
		where: { id },
		include: listingIncludes,
	});
	if (data.details)
		data = {
			...data,
			details: cleanCategoryDetails(existing.category, data.details),
		};

	// The edit form shows the photos as they will be once pending changes are
	// approved, so photos from an earlier pending edit can be kept too.
	const previousPending = (existing.pendingChanges as PendingChanges | null) ?? null;
	const currentPhotos = [...new Set([...existing.photoUrls, ...(previousPending?.photoKeys ?? [])])];

	const result = await withMergedListingPhotos(
		requester.userId,
		currentPhotos,
		data,
		async (tx, photoKeys) => {
			if (holdForReview) {
				const previous = previousPending;
				const { existingPhotoKeys: _keep, photoUploadIds: _new, photoOrder: _order, details, ...fields } = data;
				const next: PendingChanges = {
					data: {
						...(previous?.data ?? {}),
						...fields,
						...(details || previous?.data?.details
							? {
									details: {
										...(previous?.data?.details ?? {}),
										...(details ?? {}),
									},
								}
							: {}),
					},
					...((photoKeys ?? previous?.photoKeys) ? { photoKeys: photoKeys ?? previous?.photoKeys } : {}),
				};
				await tx.listing.update({
					where: { id },
					data: {
						pendingChanges: JSON.parse(JSON.stringify(next)) as Prisma.InputJsonValue,
						pendingChangesAt: new Date(),
						pendingChangesById: requester.userId,
					},
				});
				await tx.statusHistory.create({
					data: {
						entityType: "listing",
						entityId: id,
						listingId: id,
						fromStatus: "changes",
						toStatus: "PENDING",
						actorId: requester.userId,
						reason: "Changes submitted for review. The live version stays as it is until they are approved.",
					},
				});
			} else {
				const listingData = buildListingUpdate(existing.category, data);
				if (photoKeys) listingData.photoUrls = photoKeys;
				if (Object.keys(listingData).length > 0) {
					await tx.listing.update({ where: { id }, data: listingData });
				}
				if (data.details && Object.keys(data.details).length > 0) {
					await upsertCategoryDetails(tx, id, existing.category, data.details);
				}
			}
			const updated = await tx.listing.findUniqueOrThrow({
				where: { id },
				include: listingIncludes,
			});
			// Every edit is recorded, small ones too (PDF Change 20). Edits to a live
			// listing are recorded when submitted and again when approved.
			const diff = holdForReview ? pendingAuditDiff(before, data, photoKeys) : listingAuditDiff(before, updated);
			if (Object.keys(diff.after).length) {
				await tx.auditLog.create({
					data: {
						actorId: requester.userId,
						companyId: existing.companyId,
						action: holdForReview ? "listing.changes_submitted" : "listing.updated",
						entityType: "listing",
						entityId: id,
						previousValue: diff.before as Prisma.InputJsonValue,
						newValue: diff.after as Prisma.InputJsonValue,
					},
				});
			}
			return mapToListing(updated);
		},
		{ min: MIN_LISTING_PHOTOS, max: MAX_LISTING_PHOTOS },
	);

	if (holdForReview) {
		await notifyReviewers(existing, "changes", requester.userId).catch(
			logFailure(`Reviewer notification failed for listing ${id}`),
		);
	}
	return result;
};
