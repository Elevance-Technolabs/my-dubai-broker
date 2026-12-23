import { prisma } from "../../prisma/client.js";

/** Lookups of "who should hear about this", shared by every module. Deactivated users are left out. */

export const activeSuperAdminIds = async () => {
	const admins = await prisma.user.findMany({
		where: { role: "super_admin", banned: { not: true } },
		select: { id: true },
	});
	return admins.map((admin) => admin.id);
};

export const activeCompanyOwnerIds = async (companyId: string) => {
	const owners = await prisma.user.findMany({
		where: { companyId, role: "company_owner", banned: { not: true } },
		select: { id: true },
	});
	return owners.map((owner) => owner.id);
};

export const activeUserId = async (userId: string) => {
	const user = await prisma.user.findFirst({
		where: { id: userId, banned: { not: true } },
		select: { id: true },
	});
	return user?.id;
};

/** The assigned reviewer; with nobody assigned (or deactivated), the super admins, who assign it. */
export const reviewRecipientIds = async (assignedReviewerId: string | null) => {
	const reviewerId = assignedReviewerId ? await activeUserId(assignedReviewerId) : undefined;
	return reviewerId ? [reviewerId] : activeSuperAdminIds();
};

/** Platform staff who should hear about an item: every super admin, plus its assigned reviewer. */
export const staffFor = async (assignedReviewerId?: string | null) => [
	...(await activeSuperAdminIds()),
	assignedReviewerId ?? null,
];
