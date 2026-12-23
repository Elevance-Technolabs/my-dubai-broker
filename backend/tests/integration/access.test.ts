import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { type Caller, startTestApp, type TestApp } from "../support/app.js";

const ADMIN_PAGES = [
	"/api/admin/stats",
	"/api/admin/companies",
	"/api/admin/users",
	"/api/admin/leads",
	"/api/admin/audit-log",
	"/api/listings/admin",
	"/api/deals/review",
];

describe("access", () => {
	let app: TestApp;
	let admin: Caller;
	let owner: Caller;

	before(async () => {
		app = await startTestApp();
		admin = await app.signIn("super_admin");
		owner = await app.signIn("company_owner", await app.createCompany("Test Motors"));
	});
	after(() => app?.stop());

	const statuses = (paths: string[], caller: Caller | null) =>
		Promise.all(paths.map(async (path) => `${path} ${(await app.request("GET", path, caller)).status}`));

	it("keeps visitors and companies out of the admin panel", async () => {
		assert.deepEqual(
			await statuses(ADMIN_PAGES, null),
			ADMIN_PAGES.map((path) => `${path} 401`),
		);
		assert.deepEqual(
			await statuses(ADMIN_PAGES, owner),
			ADMIN_PAGES.map((path) => `${path} 403`),
		);
		assert.deepEqual(
			await statuses(ADMIN_PAGES, admin),
			ADMIN_PAGES.map((path) => `${path} 200`),
		);
	});

	it("refuses a wrong password and a made-up token", async () => {
		const { email } = await app.prisma.user.findUniqueOrThrow({ where: { id: owner.id } });
		const signIn = await app.request("POST", "/api/auth/sign-in/email", null, { email, password: "wrong-password" });
		assert.equal(signIn.status, 401);
		const fake = await app.request("GET", "/api/listings", { ...owner, token: "made-up" });
		assert.equal(fake.status, 401);
	});

	it("does not let anyone sign up outside the onboarding", async () => {
		const res = await app.request("POST", "/api/auth/sign-up/email", null, {
			email: "someone@example.test",
			password: "Some-passw0rd",
			name: "Someone",
			role: "super_admin",
		});
		assert.equal(res.status, 404);
	});

	it("shuts out a deactivated user", async () => {
		const agent = await app.signIn("agent", owner.companyId);
		await app.prisma.user.update({ where: { id: agent.id }, data: { banned: true } });
		assert.equal((await app.request("GET", "/api/leads/my-leads", agent)).status, 403);
	});

	it("follows a permission set for one user", async () => {
		const agent = await app.signIn("agent", owner.companyId);
		await app.prisma.user.update({
			where: { id: agent.id },
			data: { permissions: { "leads.view_all_company": true } },
		});
		assert.equal((await app.request("GET", "/api/leads", agent)).status, 200);
	});

	it("answers errors in one shape, without internal details", async () => {
		const res = await app.request("GET", "/api/listings/public/unknown-id");
		assert.equal(res.status, 404);
		assert.deepEqual(Object.keys(res.body).sort(), ["message", "success"]);
		assert.equal(res.body.success, false);
	});
});
