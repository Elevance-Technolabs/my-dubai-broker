import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Request } from "express";
import { z } from "zod";
import { describeError } from "../../src/middleware/error.middleware.js";
import { roleHas } from "../../src/middleware/permissions.js";
import { formatZodIssues } from "../../src/middleware/validate.js";
import { dubaiToday, permitEndsAt } from "../../src/modules/listings/listings.permits.js";
import { AppError } from "../../src/utils/AppError.js";
import { pageInfo, parsePage, skipOf } from "../../src/utils/pagination.js";
import { queryDate, queryOneOf } from "../../src/utils/request.js";

const requestWith = (query: Record<string, unknown>) => ({ query }) as unknown as Request;

describe("pagination", () => {
	it("falls back on bad values and caps the page size", () => {
		assert.deepEqual(parsePage({ page: "abc", limit: "-3" }, 20), { page: 1, limit: 20 });
		assert.deepEqual(parsePage({ page: "3", limit: "5000" }, 20), { page: 3, limit: 100 });
	});
	it("counts pages", () => {
		assert.equal(skipOf({ page: 3, limit: 10 }), 20);
		assert.equal(pageInfo(21, { page: 1, limit: 10 }).totalPages, 3);
	});
});

describe("query values", () => {
	it("accept only the allowed options", () => {
		assert.equal(queryOneOf(requestWith({ status: "LIVE" }), "status", ["LIVE", "PAUSED"]), "LIVE");
		assert.equal(queryOneOf(requestWith({ status: "x" }), "status", ["LIVE", "PAUSED"]), undefined);
		assert.equal(queryOneOf(requestWith({ status: ["LIVE"] }), "status", ["LIVE"]), undefined);
	});
	it("cover the whole end day", () => {
		const end = queryDate(requestWith({ to: "2026-03-01" }), "to", true);
		assert.equal(end?.toISOString(), "2026-03-01T23:59:59.999Z");
		assert.equal(queryDate(requestWith({ to: "soon" }), "to"), undefined);
	});
});

describe("errors", () => {
	it("pass on messages written for people", () => {
		assert.deepEqual(describeError(new AppError("Listing not found", 404)), {
			status: 404,
			message: "Listing not found",
		});
	});
	it("hide unexpected details", () => {
		const { status, message } = describeError(new Error("password authentication failed for user mdb"));
		assert.equal(status, 500);
		assert.equal(message, "Something went wrong. Please try again.");
	});
	it("name the field in a validation message", () => {
		const result = z.object({ salePrice: z.number() }).safeParse({ salePrice: "x" });
		assert.ok(!result.success);
		assert.match(formatZodIssues(result.error).message, /Sale Price must be a valid number/);
	});
});

describe("roles", () => {
	it("keep platform rights away from company roles", () => {
		for (const role of ["company_owner", "company_manager", "agent"] as const) {
			assert.equal(roleHas(role, "admin.approve_listings"), false);
			assert.equal(roleHas(role, "admin.manage_users"), false);
		}
		assert.equal(roleHas("super_admin", "admin.manage_users"), true);
		assert.equal(roleHas("platform_reviewer", "admin.manage_users"), false);
	});
});

describe("permit dates", () => {
	it("follow the Dubai calendar day", () => {
		const lateEvening = Date.UTC(2026, 0, 31, 21, 0);
		assert.equal(dubaiToday(lateEvening).toISOString().slice(0, 10), "2026-02-01");
		assert.equal(permitEndsAt(new Date("2026-02-01T00:00:00Z")).toISOString(), "2026-02-01T19:59:59.999Z");
	});
});
