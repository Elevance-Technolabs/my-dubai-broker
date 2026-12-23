import { type Prisma, UserRole } from "../../../generated/prisma/client.js";
import { invalidateUserAccess } from "../../lib/accessCache.js";
import { env } from "../../lib/env.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { type Page, pageInfo, skipOf } from "../../utils/pagination.js";
import {
	deactivateUser as deactivateCompanyUser,
	reactivateUser as reactivateCompanyUser,
} from "../companies/companies.service.js";
import { createInvitation, createStaffInvitation } from "../invitations/invitations.service.js";

// ─── Platform-wide User Management ──────────────────────────────

const STAFF_ROLES: UserRole[] = [UserRole.super_admin, UserRole.platform_reviewer];
const COMPANY_ROLES: UserRole[] = [UserRole.company_owner, UserRole.company_manager, UserRole.agent];

export const getAllUsers = async (
	page: Page,
	filters: {
		companyId?: string;
		role?: UserRole;
		search?: string;
		/** "staff" = platform staff, "partner" = company users */
		type?: string;
		/** "active" | "deactivated" */
		status?: string;
	} = {},
) => {
	const where: Prisma.UserWhereInput = {
		...(filters.companyId ? { companyId: filters.companyId } : {}),
		...(filters.role ? { role: filters.role } : {}),
		...(filters.type === "staff" ? { role: { in: STAFF_ROLES } } : {}),
		...(filters.type === "partner" ? { role: { in: COMPANY_ROLES } } : {}),
		...(filters.status === "active" ? { banned: false } : {}),
		...(filters.status === "deactivated" ? { banned: true } : {}),
		...(filters.search
			? {
					OR: [
						{ name: { contains: filters.search, mode: "insensitive" } },
						{ email: { contains: filters.search, mode: "insensitive" } },
					],
				}
			: {}),
	};

	const [users, total] = await Promise.all([
		prisma.user.findMany({
			where,
			orderBy: { createdAt: "desc" },
			skip: skipOf(page),
			take: page.limit,
			select: {
				id: true,
				name: true,
				email: true,
				role: true,
				companyId: true,
				banned: true,
				banReason: true,
				createdAt: true,
				company: { select: { id: true, name: true } },
			},
		}),
		prisma.user.count({ where }),
	]);

	return {
		users: users.map((u) => ({
			...u,
			isPlatformStaff: STAFF_ROLES.includes(u.role),
		})),
		pagination: pageInfo(total, page),
	};
};

export const updateUserRole = async (userId: string, newRole: UserRole, actorId: string, reason: string) => {
	if (userId === actorId) {
		throw new AppError("You cannot change your own role.", 400);
	}
	if (!reason?.trim()) {
		throw new AppError("A reason is required to change a role.", 400);
	}

	const user = await prisma.user.findUnique({ where: { id: userId } });
	if (!user) throw new AppError("User not found", 404);

	// Platform staff and partner users are separate: a role change can't move
	// someone between the two.
	const isStaff = STAFF_ROLES.includes(user.role);
	if (isStaff && !STAFF_ROLES.includes(newRole)) {
		throw new AppError("Platform staff can only have a platform role.", 400);
	}
	if (!isStaff && !COMPANY_ROLES.includes(newRole)) {
		throw new AppError("Partner users can only have a company role.", 400);
	}
	if (user.role === UserRole.company_owner && newRole !== UserRole.company_owner && user.companyId) {
		const owners = await prisma.user.count({
			where: {
				companyId: user.companyId,
				role: UserRole.company_owner,
				banned: false,
			},
		});
		if (owners <= 1) {
			throw new AppError("A company must keep at least one owner. Make someone else owner first.", 400);
		}
	}

	const updated = await prisma.user.update({
		where: { id: userId },
		data: { role: newRole },
		select: { id: true, name: true, email: true, role: true, companyId: true },
	});
	invalidateUserAccess(userId);

	await prisma.auditLog.create({
		data: {
			actorId,
			companyId: user.companyId,
			action: "user.role_changed",
			entityType: "user",
			entityId: userId,
			previousValue: { role: user.role },
			newValue: { role: newRole },
			reason: reason.trim(),
		},
	});

	return updated;
};

/** Super Admin invites a user into any approved company. */
export const adminInviteUser = async (actorId: string, data: { companyId?: string; email: string; role: UserRole }) => {
	const email = data.email.trim().toLowerCase();
	const staff = STAFF_ROLES.includes(data.role);
	if (!staff && !COMPANY_ROLES.includes(data.role)) {
		throw new AppError("Please choose a valid role.", 400);
	}
	const invite = { email, role: data.role };
	let invitation: Awaited<ReturnType<typeof createInvitation>>;
	if (staff) invitation = await createStaffInvitation(actorId, invite);
	else if (data.companyId) invitation = await createInvitation(data.companyId, actorId, invite);
	else throw new AppError("Company is required", 400);
	return {
		id: invitation.id,
		email: invitation.email,
		role: invitation.role,
		companyId: invitation.companyId,
		expiresAt: invitation.expiresAt,
		inviteUrl: `${env.FRONTEND_URL}/invite/${invitation.token}`,
	};
};

// Platform-wide deactivate/reactivate — delegates to the same
// company-scoped logic (lead reassignment, audit log, better-auth
// ban/unban) used by an owner managing their own team, just resolving
// the target's companyId first instead of trusting the caller's own.
export const adminDeactivateUser = async (userId: string, actorId: string, reason?: string) => {
	const user = await prisma.user.findUnique({ where: { id: userId } });
	if (!user) throw new AppError("User not found", 404);
	if (!user.companyId) {
		throw new AppError("Platform staff accounts cannot be deactivated here.", 400);
	}
	return deactivateCompanyUser(user.companyId, userId, actorId, reason);
};

export const adminReactivateUser = async (userId: string, actorId: string) => {
	const user = await prisma.user.findUnique({ where: { id: userId } });
	if (!user) throw new AppError("User not found", 404);
	if (!user.companyId) {
		throw new AppError("Platform staff accounts cannot be reactivated here.", 400);
	}
	return reactivateCompanyUser(user.companyId, userId, actorId);
};
