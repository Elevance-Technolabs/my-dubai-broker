import type { Request, Response } from "express";
import { LeadStage } from "../../../generated/prisma/enums.js";
import { pageInfo, parsePage } from "../../utils/pagination.js";
import { queryOneOf, queryText, requesterOf } from "../../utils/request.js";
import { sendSuccess } from "../../utils/response.js";
import * as leadsService from "./leads.service.js";

const LEAD_STAGES = Object.values(LeadStage);

export const createLeadHandler = async (req: Request, res: Response) => {
	const lead = await leadsService.createLead(req.body);
	sendSuccess(res, { id: lead.id }, "Enquiry submitted", 201);
};

export const getMyLeadsHandler = async (req: Request, res: Response) => {
	const page = parsePage(req.query, 20);
	const result = await leadsService.getMyLeads(req.user.id, page, {
		stage: queryOneOf(req, "stage", LEAD_STAGES),
	});
	sendSuccess(res, result);
};

export const getCompanyLeadsHandler = async (req: Request, res: Response) => {
	const page = parsePage(req.query, 20);
	const companyId = req.user.companyId;
	if (!companyId) return sendSuccess(res, { leads: [], pagination: pageInfo(0, page) });

	const result = await leadsService.getCompanyLeads(companyId, page, {
		stage: queryOneOf(req, "stage", LEAD_STAGES),
		assignedToId: queryText(req, "assignedToId"),
	});
	sendSuccess(res, result);
};

export const getLeadByIdHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const lead = await leadsService.getLeadById(id, requesterOf(req));
	sendSuccess(res, lead);
};

export const updateLeadStageHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const { stage, note, contact } = req.body;
	const lead = await leadsService.updateLeadStage(id, stage, requesterOf(req), note, contact);
	sendSuccess(res, lead, "Lead stage updated");
};

export const addLeadActivityHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const { type, note } = req.body;
	const activity = await leadsService.addLeadActivity(id, requesterOf(req), type, note);
	sendSuccess(res, activity, "Activity logged", 201);
};

export const assignLeadHandler = async (req: Request, res: Response) => {
	const id = req.params.id as string;
	const { assigneeId } = req.body;
	const lead = await leadsService.assignLead(id, assigneeId, requesterOf(req));
	sendSuccess(res, lead, "Lead reassigned");
};

export const scheduleFollowUpHandler = async (req: Request, res: Response) => {
	const followUp = await leadsService.scheduleFollowUp(
		req.params.id as string,
		requesterOf(req),
		new Date(req.body.scheduledAt),
		req.body.note,
	);
	sendSuccess(res, followUp, "Follow-up scheduled", 201);
};

export const updateFollowUpHandler = async (req: Request, res: Response) => {
	const followUp = await leadsService.updateFollowUp(
		req.params.id as string,
		req.params.followUpId as string,
		requesterOf(req),
		{
			action: req.body.action,
			scheduledAt: req.body.scheduledAt ? new Date(req.body.scheduledAt) : undefined,
			note: req.body.note,
		},
	);
	sendSuccess(res, followUp, "Follow-up updated");
};
