import type { Request, Response } from "express";
import type { UserRole } from "../../generated/prisma/enums.js";
import { AppError } from "./AppError.js";

/** Who is making the request; services check access with it. */
export type Requester = {
	userId: string;
	companyId?: string | null;
	role: UserRole;
};

export const requesterOf = (req: Request): Requester => ({
	userId: req.user.id,
	companyId: req.user.companyId,
	role: req.user.role,
});

/** The signed-in user's company, or a 403 when they have none. */
export const companyIdOf = (req: Request): string => {
	const companyId = req.user.companyId;
	if (!companyId) throw new AppError("You must belong to a company.", 403);
	return companyId;
};

/** A trimmed query value, or undefined when missing, empty or not text. */
export const queryText = (req: Request, key: string, maxLength = 200): string | undefined => {
	const value = req.query[key];
	return typeof value === "string" && value.trim() ? value.trim().slice(0, maxLength) : undefined;
};

/** A query value only if it is one of the allowed ones; anything else means "no filter". */
export const queryOneOf = <T extends string>(req: Request, key: string, allowed: readonly T[]): T | undefined => {
	const value = queryText(req, key);
	return allowed.find((option) => option === value);
};

/** The allowed values in a comma-separated query value (?assetType=JET,TURBOPROP); none means "no filter". */
export const queryListOf = <T extends string>(req: Request, key: string, allowed: readonly T[]): T[] | undefined => {
	const asked = queryText(req, key)?.split(",") ?? [];
	const values = allowed.filter((option) => asked.includes(option));
	return values.length ? values : undefined;
};

/** The texts in a comma-separated query value (?brand=Ferrari,Bentley); none means "no filter". */
export const queryTexts = (req: Request, key: string, maxCount = 20): string[] | undefined => {
	const values = (queryText(req, key, 1000) ?? "").split(",").flatMap((value) => value.trim() || []);
	return values.length ? values.slice(0, maxCount) : undefined;
};

/** A date query value; a plain day used as an end date covers the whole day. */
export const queryDate = (req: Request, key: string, endOfDay = false): Date | undefined => {
	const value = queryText(req, key);
	if (!value) return undefined;
	const date = new Date(endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999Z` : value);
	return Number.isNaN(date.getTime()) ? undefined : date;
};

export const queryNumber = (req: Request, key: string): number | undefined => {
	const value = queryText(req, key);
	const number = value === undefined ? Number.NaN : Number(value);
	return Number.isFinite(number) ? number : undefined;
};

/** A smallest and largest value; undefined when neither is given. */
export const queryRange = (req: Request, minKey: string, maxKey: string) => {
	const min = queryNumber(req, minKey);
	const max = queryNumber(req, maxKey);
	return min === undefined && max === undefined ? undefined : { min, max };
};

/** Sends a CSV download named `<name>-<today>.csv`. */
export const sendCsv = (res: Response, name: string, csv: string) => {
	res.setHeader("Content-Type", "text/csv; charset=utf-8");
	res.setHeader("Content-Disposition", `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
	res.send(csv);
};
