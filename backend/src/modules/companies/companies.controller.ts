import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/response.js";
import * as companiesService from "./companies.service.js";
import { getCompanyDashboard } from "./companies.dashboard.js";
import { mapCompanyMedia } from "./companies.mapper.js";
import { getUserProfile } from "../admin/admin.userProfile.js";

export const updateOnboardingHandler = async (req: Request, res: Response) => {
	const company = await companiesService.updateOnboarding(req.body);
	sendSuccess(res, company, "Company account created successfully");
};

export const getOnboardingStatusHandler = async (
	req: Request,
	res: Response,
) => {
	const userId = req.user?.id;
	if (!userId) {
		return sendSuccess(res, { isCompleted: false }, "No active session");
	}
	const status = await companiesService.getOnboardingStatus(userId);
	if (!status) {
		throw new AppError("Company not found for user", 404);
	}
	sendSuccess(res, status, "Onboarding status retrieved successfully");
};

export const getMyCompanyHandler = async (req: Request, res: Response) => {
	const userId = req.user?.id;
	if (!userId) {
		throw new AppError("No active session", 401);
	}
	const company = await companiesService.getCompanyByUserId(userId);
	if (!company) {
		return sendSuccess(res, null, "No company found for user");
	}
	sendSuccess(
		res,
		await mapCompanyMedia(company),
		"Company retrieved successfully",
	);
};

export const resubmitRegistrationHandler = async (req: Request, res: Response) => {
	const company = await companiesService.resubmitRegistration(req.user.id, req.body);
	sendSuccess(res, company ? await mapCompanyMedia(company) : null, "Registration resubmitted for review");
};

// ─── Team management ────────────────────────────────────────────

export const getCompanyUsersHandler = async (req: Request, res: Response) => {
	const companyId = req.user.companyId as string | undefined;
	if (!companyId) throw new AppError("You must belong to a company.", 403);

	const users = await companiesService.getCompanyUsers(companyId);
	sendSuccess(res, users);
};

/** A team member's profile for the company owner / manager (Team page). */
export const getTeamMemberProfileHandler = async (req: Request, res: Response) => {
	const companyId = req.user.companyId as string | undefined;
	if (!companyId) throw new AppError("You must belong to a company.", 403);
	if (req.user.role !== "company_owner" && req.user.role !== "company_manager") {
		throw new AppError("Only the company owner or a manager can open team profiles.", 403);
	}
	sendSuccess(res, await getUserProfile(req.params.userId as string, { companyId }));
};

export const deactivateUserHandler = async (req: Request, res: Response) => {
	const companyId = req.user.companyId as string | undefined;
	if (!companyId) throw new AppError("You must belong to a company.", 403);
	const userId = req.params.userId as string;

	const result = await companiesService.deactivateUser(
		companyId,
		userId,
		req.user.id,
		req.body?.reason,
	);
	sendSuccess(res, result, "User deactivated");
};

export const updateUserPermissionsHandler = async (req: Request, res: Response) => {
	const companyId = req.user.companyId as string | undefined;
	if (!companyId) throw new AppError("You must belong to a company.", 403);
	const userId = req.params.userId as string;

	const updated = await companiesService.updateUserPermissions(
		companyId,
		userId,
		req.user.id,
		req.body.permissions,
	);
	sendSuccess(res, updated, "Permissions updated");
};

export const reactivateUserHandler = async (req: Request, res: Response) => {
	const companyId = req.user.companyId as string | undefined;
	if (!companyId) throw new AppError("You must belong to a company.", 403);
	const userId = req.params.userId as string;

	await companiesService.reactivateUser(companyId, userId, req.user.id);
	sendSuccess(res, null, "User reactivated");
};

// ─── Dashboard ──────────────────────────────────────────────────

export const getCompanyDashboardHandler = async (req: Request, res: Response) => {
	const date = (key: string, endOfDay = false) => {
		const v = typeof req.query[key] === "string" ? (req.query[key] as string) : "";
		if (!v) return undefined;
		const d = new Date(endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T23:59:59.999Z` : v);
		return Number.isNaN(d.getTime()) ? undefined : d;
	};
	const dashboard = await getCompanyDashboard(
		{ userId: req.user.id, companyId: req.user.companyId, role: req.user.role },
		{
			from: date("from"),
			to: date("to", true),
			category: typeof req.query.category === "string" && req.query.category ? req.query.category : undefined,
			agentId: typeof req.query.agentId === "string" && req.query.agentId ? req.query.agentId.slice(0, 100) : undefined,
		},
	);
	sendSuccess(res, dashboard);
};
