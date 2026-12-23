import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startTestApp, type TestApp } from "../support/app.js";

describe("sign-in limit", () => {
	let app: TestApp;
	before(async () => {
		// The limit only runs in production mode.
		process.env.NODE_ENV = "production";
		app = await startTestApp();
	});
	after(() => app?.stop());

	const attempt = async (visitor: string) => {
		const body = { email: "nobody@example.test", password: "wrong-password" };
		const headers = {
			origin: "http://localhost:3000",
			"cf-connecting-ip": visitor,
			// As on Render: several addresses, none of them marked as the visitor's.
			"x-forwarded-for": `${visitor}, 172.70.0.1, 10.0.0.1`,
		};
		return (await app.request("POST", "/api/auth/sign-in/email", null, body, headers)).status;
	};

	it("stops one visitor's repeated attempts without blocking the others", async () => {
		const first = [];
		for (let i = 0; i < 4; i++) first.push(await attempt("203.0.113.1"));
		assert.deepEqual(first, [401, 401, 401, 429]);
		assert.equal(await attempt("203.0.113.2"), 401);
	});
});
