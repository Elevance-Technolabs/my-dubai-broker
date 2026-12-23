import type { Request, Response } from "express";
import { ApprovalStatus, CompanyStatus, LeadStage, UserRole } from "../../../generated/prisma/client.js";
import { isReviewerOnly } from "../../middleware/permissions.js";
import { AppError } from "../../utils/AppError.js";
import { parsePage } from "../../utils/pagination.js";
import { queryDate, queryOneOf, queryText, sendCsv } from "../../utils/request.js";
import { sendSuccess } from "../../utils/response.js";
import { mapCompanyMedia } from "../companies/companies.mapper.js";
import { updateDevelopers } from "../listings/developers.js";
import { CATEGORIES } from "../listings/listings.constants.js";
import { updateAlertThresholds } from "../notifications/alerts.js";
import { recalculateAllScores } from "../scoring/scoring.service.js";
import { exportAuditLogCsv, getAuditLog } from "./admin.audit.js";
import * as companies from "./admin.companies.js";
import { getCompany360 } from "./admin.company360.js";
import * as configuration from "./admin.configuration.js";
import { getAdminLeads } from "./admin.leads.js";
import { getListingApprovalQueue } from "./admin.listingQueue.js";
import { getPlatformStats } from "./admin.overview.js";
import { exportReportCsv } from "./admin.reportExports.js";
import { getReportSummary } from "./admin.reports.js";
import { getUserProfile } from "./admin.userProfile.js";
import * as users from "./admin.users.js";
import { alertConfigSchema, developersConfigSchema } from "./admin.validation.js";

// ─── Overview ─────────────────────────────────────────────────

/** A platform reviewer only sees what is assigned to them. */
const assignedToOf = (req: Request) => (isReviewerOnly(req.user.role) ? req.user.id : undefined);

export const getPlatformStatsHandler = async (req: Request, res: Response) => {
	const stats = await getPlatformStats(assignedToOf(req));
	sendSuccess(res, stats);
};

// ─── Company Queue ─────────────────────────────────────────────

// Only known values reach the database; anything else means "all".
const COMPANY_STATUS_FILTERS = ["AWAITING", ...Object.values(CompanyStatus)] as const;

export const getCompaniesHandler = async (req: Request, res: Response) => {
	const page = parsePage(req.query, 20);
	const result = await companies.getCompanyQueue(page, {
		assignedTo: assignedToOf(req),
		status: queryOneOf(req, "status", COMPANY_STATUS_FILTERS),
		search: queryText(req, "search"),
		category: queryOneOf(req, "category", CATEGORIES),
		reviewerId: queryText(req, "reviewerId"),
		dateFrom: queryDate(req, "dateFrom"),
		dateTo: queryDate(req, "dateTo", true),
		sort: queryText(req, "sort"),
	});
	const withMedia = await Promise.all(result.companies.map(mapCompanyMedia));
	sendSuccess(res, { ...result, companies: withMedia });
};

export const getUserProfileHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await getUserProfile(req.params.id as string));
};

export const getCompany360Handler = async (req: Request, res: Response) => {
	const data = await getCompany360(req.params.id as string);
	// Documents are opened through short-lived signed links (staff only).
	sendSuccess(res, { ...data, company: await mapCompanyMedia(data.company) });
};

export const getCompanyByIdHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const company = await companies.getCompanyById(id);
	if (!company) throw new AppError("Company not found", 404);
	sendSuccess(res, await mapCompanyMedia(company));
};

export const updateCompanyStatusHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const { status, rejectionReason, reason, internalNote } = req.body;
	const actorId = req.user.id;

	const company = await companies.updateCompanyStatus(id, status, actorId, {
		rejectionReason,
		reason,
		internalNote,
	});
	sendSuccess(res, company, `Company status updated to ${status}`);
};

// ─── Listing Approval Queue ────────────────────────────────────

export const getListingApprovalQueueHandler = async (req: Request, res: Response) => {
	const page = parsePage(req.query, 20);

	const result = await getListingApprovalQueue(page, {
		assignedTo: assignedToOf(req),
		approvalStatus: queryOneOf(req, "approvalStatus", Object.values(ApprovalStatus)),
		category: queryOneOf(req, "category", CATEGORIES),
		companyId: queryText(req, "companyId"),
		search: queryText(req, "search"),
	});
	sendSuccess(res, result);
};

// ─── Audit Log ─────────────────────────────────────────────────

export const getAuditLogHandler = async (req: Request, res: Response) => {
	const page = parsePage(req.query, 50);

	sendSuccess(res, await getAuditLog({ ...page, ...auditQuery(req) }));
};

/** Audit filters from the query string; unknown values are ignored. */
const auditQuery = (req: Request) => ({
	entityType: queryOneOf(req, "entityType", [
		"listing",
		"company",
		"user",
		"document",
		"deal",
		"configuration",
		"invitation",
		"lead",
	]),
	entityId: queryText(req, "entityId", 100),
	actorId: queryText(req, "actorId", 100),
	companyId: queryText(req, "companyId", 100),
	category: queryOneOf(req, "category", CATEGORIES),
	action: queryText(req, "action", 100),
	severity: queryOneOf(req, "severity", ["major", "minor"] as const),
	from: queryDate(req, "from"),
	to: queryDate(req, "to", true),
});

export const exportAuditLogHandler = async (req: Request, res: Response) => {
	const csv = await exportAuditLogCsv(auditQuery(req));
	sendCsv(res, `audit-log`, csv);
};

// ─── Platform-wide User Management ────────────────────────────

export const getAllUsersHandler = async (req: Request, res: Response) => {
	const page = parsePage(req.query, 50);

	const result = await users.getAllUsers(page, {
		companyId: queryText(req, "companyId"),
		role: queryOneOf(req, "role", Object.values(UserRole)),
		search: queryText(req, "search"),
		type: queryText(req, "type"),
		status: queryText(req, "status"),
	});
	sendSuccess(res, result);
};

export const updateUserRoleHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const { role, reason } = req.body;
	const updated = await users.updateUserRole(id, role, req.user.id, reason);
	sendSuccess(res, updated, "User role updated");
};

export const adminDeactivateUserHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const { reason } = req.body;
	const result = await users.adminDeactivateUser(id, req.user.id, reason);
	sendSuccess(res, result, "User deactivated");
};

export const adminReactivateUserHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	await users.adminReactivateUser(id, req.user.id);
	sendSuccess(res, null, "User reactivated");
};

// ─── Reviewers, notes, documents ──────────────────────────────

export const getReviewersHandler = async (_req: Request, res: Response) => {
	sendSuccess(res, await companies.getReviewers());
};

export const setCompanyReviewerHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	sendSuccess(
		res,
		await companies.setCompanyReviewer(id, req.body.reviewerId ?? null, req.user.id),
		"Reviewer updated",
	);
};

export const addCompanyNoteHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const note = await companies.addCompanyNote(id, req.body.body, req.body.isInternal !== false, req.user.id);
	sendSuccess(res, note, "Note added", 201);
};

export const updateCompanyDocumentHandler = async (req: Request, res: Response) => {
	const { id, documentId } = req.params as { id: string; documentId: string };
	sendSuccess(res, await companies.updateCompanyDocument(id, documentId, req.body, req.user.id), "Document updated");
};

// ─── Users: invite ────────────────────────────────────────────

export const adminInviteUserHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await users.adminInviteUser(req.user.id, req.body), "Invitation sent", 201);
};

// ─── Leads, Reports, Configuration ────────────────────────────

export const getAdminLeadsHandler = async (req: Request, res: Response) => {
	sendSuccess(
		res,
		await getAdminLeads({
			...parsePage(req.query, 25),
			companyId: queryText(req, "companyId"),
			assignedToId: queryText(req, "assignedToId"),
			overdueOnly: req.query.overdueOnly === "true",
			search: queryText(req, "search"),
			dateFrom: queryDate(req, "dateFrom"),
			dateTo: queryDate(req, "dateTo", true),
			category: queryOneOf(req, "category", CATEGORIES),
			source: queryText(req, "source"),
			response: queryOneOf(req, "response", ["unanswered", "overdue", "answered"] as const),
			followUp: queryOneOf(req, "followUp", ["overdue", "today", "upcoming"] as const),
			stage: queryOneOf(req, "stage", Object.values(LeadStage)),
			assignedTo: assignedToOf(req),
		}),
	);
};

const reportQuery = (req: Request) => ({
	from: queryDate(req, "from"),
	to: queryDate(req, "to", true),
	category: queryOneOf(req, "category", CATEGORIES),
	companyId: queryText(req, "companyId"),
});

export const getReportSummaryHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await getReportSummary(reportQuery(req)));
};

export const exportReportHandler = async (req: Request, res: Response) => {
	const type = req.params.type as string;
	const csv = await exportReportCsv(type, reportQuery(req));
	sendCsv(res, `${type}-report`, csv);
};

export const getConfigurationHandler = async (_req: Request, res: Response) => {
	sendSuccess(res, await configuration.getConfiguration());
};

export const updateQualityConfigHandler = async (req: Request, res: Response) => {
	const result = await configuration.updateQualityConfig(req.body.components, req.body.reason, req.user.id);
	sendSuccess(res, result, "Quality rules updated and scores recalculated");
};

export const updateRankingConfigHandler = async (req: Request, res: Response) => {
	const result = await configuration.updateRankingConfig(req.body.components, req.body.reason, req.user.id);
	sendSuccess(res, result, "Ranking rules updated and visibility recalculated");
};

export const updateDevelopersConfigHandler = async (req: Request, res: Response) => {
	const { reason, developers } = developersConfigSchema.parse(req.body);
	sendSuccess(res, await updateDevelopers(developers, reason, req.user.id), "Developer list updated");
};

export const updateAlertConfigHandler = async (req: Request, res: Response) => {
	const { reason, ...values } = alertConfigSchema.parse(req.body);
	sendSuccess(res, await updateAlertThresholds(values, reason, req.user.id), "Alert thresholds updated");
};

export const recalculateScoresHandler = async (_req: Request, res: Response) => {
	sendSuccess(res, await recalculateAllScores(), "Scores recalculated");
};
