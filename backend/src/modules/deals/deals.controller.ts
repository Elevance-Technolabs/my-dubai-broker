import type { Request, Response } from "express";
import { DealClaimStatus } from "../../../generated/prisma/enums.js";
import { isReviewerOnly } from "../../middleware/permissions.js";
import { parsePage } from "../../utils/pagination.js";
import { queryOneOf, queryText, requesterOf } from "../../utils/request.js";
import { sendSuccess } from "../../utils/response.js";
import { CATEGORIES } from "../listings/listings.constants.js";
import * as deals from "./deals.service.js";
import { submitClaimSchema, updateClaimSchema } from "./deals.validation.js";

// The validate middleware checks the body; parse() here also converts it (numbers, dates).
const STATUSES = Object.values(DealClaimStatus);

export const listCompanyClaimsHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await deals.listCompanyClaims(requesterOf(req)));
};

export const submitClaimHandler = async (req: Request, res: Response) => {
	sendSuccess(
		res,
		await deals.submitClaim(requesterOf(req), submitClaimSchema.parse(req.body)),
		"Deal sent for verification",
		201,
	);
};

export const updateClaimHandler = async (req: Request, res: Response) => {
	sendSuccess(
		res,
		await deals.updateClaim(req.params.id as string, requesterOf(req), updateClaimSchema.parse(req.body)),
		"Deal updated and sent again",
	);
};

export const getClaimHandler = async (req: Request, res: Response) => {
	sendSuccess(res, await deals.getClaim(req.params.id as string, requesterOf(req)));
};

export const evidenceLinkHandler = async (req: Request, res: Response) => {
	const index = Number(req.params.index);
	sendSuccess(
		res,
		await deals.evidenceLink(req.params.id as string, Number.isInteger(index) ? index : -1, requesterOf(req)),
	);
};

export const reviewQueueHandler = async (req: Request, res: Response) => {
	sendSuccess(
		res,
		await deals.listClaimsForReview({
			status: queryOneOf(req, "status", STATUSES),
			companyId: queryText(req, "companyId"),
			category: queryOneOf(req, "category", CATEGORIES),
			search: queryText(req, "search", 100),
			...parsePage(req.query, 25),
			assignedTo: isReviewerOnly(req.user.role) ? req.user.id : undefined,
		}),
	);
};

export const decideClaimHandler = async (req: Request, res: Response) => {
	sendSuccess(
		res,
		await deals.decideClaim(req.params.id as string, requesterOf(req), req.body.decision, req.body.reason),
		"Decision saved",
	);
};
