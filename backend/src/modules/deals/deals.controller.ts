import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/response.js";
import * as deals from "./deals.service.js";
import { submitClaimSchema, updateClaimSchema } from "./deals.validation.js";

// The validate middleware checks the body; parse() here also converts it (numbers, dates).
const requester = (req: Request) => ({ userId: req.user.id, companyId: req.user.companyId, role: req.user.role });
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const STATUSES = ["SUBMITTED", "MORE_INFO_REQUIRED", "APPROVED", "REJECTED"] as const;

export const listCompanyClaimsHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await deals.listCompanyClaims(requester(req)));
};

export const submitClaimHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await deals.submitClaim(requester(req), submitClaimSchema.parse(req.body)), "Deal sent for verification", 201);
};

export const updateClaimHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await deals.updateClaim(req.params.id as string, requester(req), updateClaimSchema.parse(req.body)), "Deal updated and sent again");
};

export const getClaimHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await deals.getClaim(req.params.id as string, requester(req)));
};

export const evidenceLinkHandler = async (req: Request, res: Response) => {
	const index = Number(req.params.index);
	sendSuccess(res, await deals.evidenceLink(req.params.id as string, Number.isInteger(index) ? index : -1, requester(req)));
};

export const reviewQueueHandler = async (req: Request, res: Response) => {
	const status = str(req.query.status);
	sendSuccess(
		res,
		await deals.listClaimsForReview({
			status: (STATUSES as readonly string[]).includes(status ?? "") ? (status as (typeof STATUSES)[number]) : undefined,
			companyId: str(req.query.companyId),
			category: str(req.query.category),
			search: str(req.query.search)?.slice(0, 100),
			page: Number(req.query.page) || 1,
			limit: Number(req.query.limit) || 25,
			assignedTo: req.user.role === "platform_reviewer" ? req.user.id : undefined,
		}),
	);
};

export const decideClaimHandler = async (req: Request, res: Response) => {
	sendSuccess(
		res,
		await deals.decideClaim(req.params.id as string, requester(req), req.body.decision, req.body.reason),
		"Decision saved",
	);
};
