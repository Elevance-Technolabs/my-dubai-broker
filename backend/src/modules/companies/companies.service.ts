import { CompanyOnboardingStep, CompanyStatus, Prisma } from "../../../generated/prisma/client.js";
import { invalidateUserAccess } from "../../lib/accessCache.js";
import { auth } from "../../lib/auth.js";
import { logFailure, logger } from "../../lib/logger.js";
import { signUpError } from "../../lib/signUpError.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { withAttachedUploads } from "../uploads/uploads.service.js";
import { reviewRecipientIds } from "../users/users.repository.js";
import {
	assertDocumentsFitCategory,
	IMAGE_UPLOAD_FIELDS,
	toSnake,
	UPLOAD_FIELDS,
	type UploadField,
	uploadIdsOf,
} from "./companies.documents.js";
import type { OnboardingData, ResubmissionData } from "./companies.validation.js";

export const getCompanyByUserId = async (userId: string) => {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		include: { company: { include: { documents: true } } },
	});
	return user?.company;
};

export const updateOnboarding = async (data: OnboardingData) => {
	const { name, ownerEmail, password } = data;

	const uploadFields = UPLOAD_FIELDS.filter((field) => data[`${field}UploadId`]);
	const uploadIds = uploadIdsOf(data);

	// Checked before the account is created, so a refused application leaves nothing behind.
	assertDocumentsFitCategory(data.category, data);
	// better-auth does not report a taken email while verification is
	// required (it answers as if the sign-up worked), so check it here.
	const taken = await prisma.user.findUnique({
		where: { email: String(ownerEmail).trim().toLowerCase() },
		select: { id: true },
	});
	if (taken)
		throw new AppError("An account with this email already exists. Sign in instead, or use a different email.", 409);

	// 1. Create User using better-auth
	let userResponse: Awaited<ReturnType<typeof auth.api.signUpEmail>>;
	try {
		userResponse = await auth.api.signUpEmail({
			body: {
				email: ownerEmail,
				password: password,
				name: name, // Using company name as user name for now, or we could add ownerName
			},
		});
	} catch (error) {
		logger.error({ err: error }, "Sign-up failed");
		throw signUpError(error);
	}

	if (!userResponse?.user) {
		throw new AppError("Failed to create user account", 400);
	}

	const userId = userResponse.user.id;

	// 2. Create Company. signUpEmail above runs outside this transaction, so if
	// anything below fails, delete the just-created account (sessions/accounts
	// cascade) — otherwise it's left as a company-less user and a retry with
	// the same email fails with "user already exists".
	let company: Awaited<ReturnType<typeof createOnboardedCompany>>;
	try {
		company = await createOnboardedCompany(data, userId, uploadFields, uploadIds);
	} catch (error) {
		await prisma.user.delete({ where: { id: userId } }).catch((cleanupError) => {
			logger.error({ err: cleanupError }, "Failed to roll back onboarding user");
		});
		throw error;
	}

	// The account works once the owner enters the 6-digit code emailed now.
	// If this email fails, the verification screen can send a new code.
	await auth.api
		.sendVerificationOTP({
			body: { email: userResponse.user.email, type: "email-verification" },
		})
		.catch(logFailure("Failed to send the sign-up verification code"));

	return company;
};

const createOnboardedCompany = (
	data: OnboardingData,
	userId: string,
	uploadFields: UploadField[],
	uploadIds: string[],
) => {
	const { name, description, address, contactEmail, contactPhone, websiteUrl, languages, socialMedia, category } = data;

	return withAttachedUploads(null, uploadIds, async (tx, keys) => {
		const keyFor = (field: UploadField): string => {
			const key = keys[uploadIds.indexOf(data[`${field}UploadId`] ?? "")];
			if (!key) throw new AppError(`Upload for ${field} not found`, 400);
			return key;
		};
		const mediaKeys = Object.fromEntries(
			uploadFields
				.filter((field) => IMAGE_UPLOAD_FIELDS.includes(field))
				.map((field) => [`${field}Url`, keyFor(field)]),
		);
		const documentRows = uploadFields
			.filter((field) => !IMAGE_UPLOAD_FIELDS.includes(field))
			.map((field) => {
				// Optional details the partner entered next to the upload.
				const details = data.documentDetails?.[field] ?? {};
				const date = (v?: string) => (v ? new Date(v) : undefined);
				return {
					documentType: toSnake(field),
					fileUrl: keyFor(field),
					documentNumber: details.documentNumber?.trim() || undefined,
					issuingAuthority: details.issuingAuthority?.trim() || undefined,
					issueDate: date(details.issueDate),
					expiryDate: date(details.expiryDate),
				};
			});

		const company = await tx.company.create({
			data: {
				name,
				description,
				address,
				contactEmail,
				contactPhone,
				websiteUrl,
				languages: languages || ["English"],
				socialMedia: socialMedia || {},
				category,
				...mediaKeys,
				...(documentRows.length > 0 ? { documents: { create: documentRows } } : {}),
				onboardingStep: CompanyOnboardingStep.COMPLETED,
				onboardingCompletedAt: new Date(),
				status: CompanyStatus.SUBMITTED,
			},
		});

		// 3. Link User to Company and set role
		await tx.user.update({
			where: { id: userId },
			data: {
				companyId: company.id,
				role: "company_owner",
			},
		});

		// 4. Record the DRAFT -> SUBMITTED transition so it shows up in the
		// admin approval queue and the company's status history.
		await tx.statusHistory.create({
			data: {
				entityType: "company",
				entityId: company.id,
				companyId: company.id,
				fromStatus: CompanyStatus.DRAFT,
				toStatus: CompanyStatus.SUBMITTED,
				actorId: userId,
				reason: "Onboarding completed",
			},
		});

		return company;
	});
};

export const getOnboardingStatus = async (userId: string) => {
	const company = await getCompanyByUserId(userId);
	if (!company) return null;

	return {
		step: company.onboardingStep,
		isCompleted: company.onboardingStep === CompanyOnboardingStep.COMPLETED,
		category: company.category,
	};
};

// ─── Team management ────────────────────────────────────────────

export const getCompanyUsers = async (companyId: string) => {
	return prisma.user.findMany({
		where: { companyId },
		select: {
			id: true,
			name: true,
			email: true,
			role: true,
			phone: true,
			banned: true,
			banReason: true,
			permissions: true,
			createdAt: true,
		},
		orderBy: { createdAt: "asc" },
	});
};

export const deactivateUser = async (companyId: string, userId: string, actorId: string, reason?: string) => {
	const user = await prisma.user.findUnique({ where: { id: userId } });
	if (!user || user.companyId !== companyId) {
		throw new AppError("User not found in your company", 404);
	}
	if (user.role === "company_owner") {
		throw new AppError("The company owner cannot be deactivated.", 400);
	}
	if (user.id === actorId) throw new AppError("You cannot deactivate your own account.", 400);
	if (user.banned) throw new AppError("This user is already deactivated.", 400);

	// Ban the account and end every session at once, so access stops
	// immediately. (Better Auth's banUser endpoint needs an admin session of
	// its own, so it can't be called from here.)
	await prisma.$transaction([
		prisma.user.update({
			where: { id: userId },
			data: {
				banned: true,
				banReason: reason?.trim() || "Deactivated by the company",
				banExpires: null,
			},
		}),
		prisma.session.deleteMany({ where: { userId } }),
	]);
	invalidateUserAccess(userId);

	// Reassign this user's still-open leads to the company owner so nothing
	// goes unattended. Listings keep their original creatorId — the plan is
	// explicit that the company owns business records; the user account only
	// controls access, so historical listing ownership is preserved as-is.
	const owner = await prisma.user.findFirst({
		where: { companyId, role: "company_owner" },
		select: { id: true },
	});

	let reassignedLeads = 0;
	if (owner) {
		const result = await prisma.lead.updateMany({
			where: { assignedToId: userId, stage: { notIn: ["WON", "LOST"] } },
			data: { assignedToId: owner.id },
		});
		reassignedLeads = result.count;
	}

	await prisma.auditLog.create({
		data: {
			actorId,
			companyId,
			action: "user.deactivated",
			entityType: "user",
			entityId: userId,
			reason,
			newValue: { reassignedLeads, reassignedTo: owner?.id },
		},
	});

	return { reassignedLeads };
};

export const updateUserPermissions = async (
	companyId: string,
	userId: string,
	actorId: string,
	permissions: Record<string, boolean>,
) => {
	const user = await prisma.user.findUnique({ where: { id: userId } });
	if (!user || user.companyId !== companyId) {
		throw new AppError("User not found in your company", 404);
	}

	const merged = {
		...((user.permissions as Record<string, boolean> | null) ?? {}),
		...permissions,
	};
	const updated = await prisma.user.update({
		where: { id: userId },
		data: { permissions: merged },
		select: { id: true, permissions: true },
	});
	invalidateUserAccess(userId);

	await prisma.auditLog.create({
		data: {
			actorId,
			companyId,
			action: "user.permissions_updated",
			entityType: "user",
			entityId: userId,
			previousValue: { permissions: user.permissions },
			newValue: { permissions: merged },
		},
	});

	return updated;
};

export const reactivateUser = async (companyId: string, userId: string, actorId: string) => {
	const user = await prisma.user.findUnique({ where: { id: userId } });
	if (!user || user.companyId !== companyId) {
		throw new AppError("User not found in your company", 404);
	}

	if (!user.banned) throw new AppError("This user is already active.", 400);

	await prisma.user.update({
		where: { id: userId },
		data: { banned: false, banReason: null, banExpires: null },
	});
	invalidateUserAccess(userId);

	await prisma.auditLog.create({
		data: {
			actorId,
			companyId,
			action: "user.reactivated",
			entityType: "user",
			entityId: userId,
		},
	});
};

// ─── Resubmission after "changes required" ──────────────────────

/**
 * The owner updates the company registration the platform sent back and
 * resubmits it. Fields are replaced; a new upload replaces the document of
 * the same type (its review starts again); details entered for a document
 * without a new file update that document. The company goes back to the
 * review queue and the reviewer (or every reviewer) is notified.
 */
export const resubmitRegistration = async (userId: string, data: ResubmissionData) => {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		include: { company: { include: { documents: true } } },
	});
	const company = user?.company;
	if (!company) throw new AppError("You must belong to a company.", 403);
	if (user.role !== "company_owner") throw new AppError("Only the company owner can update the registration.", 403);
	if (company.status !== CompanyStatus.CHANGES_REQUIRED) {
		throw new AppError("The registration can only be updated when the platform has asked for changes.", 400);
	}

	assertDocumentsFitCategory(company.category, data, new Set(company.documents.map((d) => d.documentType)));

	const uploadFields = UPLOAD_FIELDS.filter((field) => data[`${field}UploadId`]);
	const uploadIds = uploadIdsOf(data);
	const date = (v?: string) => (v ? new Date(v) : null);

	try {
		await withAttachedUploads(userId, uploadIds, async (tx, keys) => {
			const keyFor = (field: UploadField) => {
				const key = keys[uploadIds.indexOf(data[`${field}UploadId`] ?? "")];
				if (!key) throw new AppError(`Upload for ${field} not found`, 400);
				return key;
			};
			const mediaKeys = Object.fromEntries(
				uploadFields.filter((f) => IMAGE_UPLOAD_FIELDS.includes(f)).map((f) => [`${f}Url`, keyFor(f)]),
			);

			await tx.company.update({
				where: { id: company.id },
				data: {
					name: data.name,
					description: data.description,
					address: data.address,
					contactEmail: data.contactEmail,
					contactPhone: data.contactPhone,
					websiteUrl: data.websiteUrl || null,
					languages: data.languages,
					...(data.socialMedia ? { socialMedia: data.socialMedia } : {}),
					...mediaKeys,
					status: CompanyStatus.SUBMITTED,
				},
			});

			// Documents: replace files, update details.
			const documentFields = UPLOAD_FIELDS.filter((f) => !IMAGE_UPLOAD_FIELDS.includes(f));
			for (const field of documentFields) {
				const type = toSnake(field);
				const existing = company.documents.find((d) => d.documentType === type);
				const details = data.documentDetails?.[field];
				const detailData = details
					? {
							documentNumber: details.documentNumber?.trim() || null,
							issuingAuthority: details.issuingAuthority?.trim() || null,
							issueDate: date(details.issueDate),
							expiryDate: date(details.expiryDate),
						}
					: {};
				if (data[`${field}UploadId`]) {
					const fileData = {
						fileUrl: keyFor(field),
						status: "UPLOADED" as const,
						reviewNote: null,
						...detailData,
					};
					if (existing)
						await tx.companyDocument.update({
							where: { id: existing.id },
							data: fileData,
						});
					else
						await tx.companyDocument.create({
							data: { companyId: company.id, documentType: type, ...fileData },
						});
				} else if (existing && details) {
					await tx.companyDocument.update({
						where: { id: existing.id },
						data: detailData,
					});
				}
			}

			await tx.statusHistory.create({
				data: {
					entityType: "company",
					entityId: company.id,
					companyId: company.id,
					fromStatus: CompanyStatus.CHANGES_REQUIRED,
					toStatus: CompanyStatus.SUBMITTED,
					actorId: userId,
					reason: "Updated and resubmitted for review",
				},
			});
			await tx.auditLog.create({
				data: {
					actorId: userId,
					companyId: company.id,
					action: "company.resubmitted",
					entityType: "company",
					entityId: company.id,
					newValue: {
						replacedDocuments: uploadFields.filter((f) => !IMAGE_UPLOAD_FIELDS.includes(f)).map(toSnake),
					},
				},
			});
		});
	} catch (error) {
		if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
			throw new AppError("Another company already uses this name.", 409);
		}
		throw error;
	}

	await notifyStaffOfResubmission(company).catch(logFailure("Resubmission notification failed"));
	return getCompanyByUserId(userId);
};

/** The assigned reviewer, or every active super admin and reviewer. */
const notifyStaffOfResubmission = async (company: { id: string; name: string; assignedReviewerId: string | null }) => {
	const recipients = await reviewRecipientIds(company.assignedReviewerId);
	if (recipients.length === 0) return;
	await prisma.notification.createMany({
		data: recipients.map((userId) => ({
			userId,
			priority: "MEDIUM" as const,
			type: "company_resubmitted",
			title: "Company registration resubmitted",
			body: `${company.name} updated their registration after your change request. Please review it again.`,
			actionUrl: `/admin/companies?company=${company.id}`,
			dedupeKey: `company:${company.id}:review`,
			lastTriggeredAt: new Date(),
		})),
	});
};
