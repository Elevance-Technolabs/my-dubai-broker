import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { type Caller, startTestApp, type TestApp } from "../support/app.js";

describe("enquiries", () => {
	let app: TestApp;
	let owner: Caller;
	let rival: Caller;
	let listingId: string;

	before(async () => {
		app = await startTestApp();
		const companyId = await app.createCompany("Test Yachts", "YACHTS");
		owner = await app.signIn("company_owner", companyId);
		rival = await app.signIn("company_owner", await app.createCompany("Rival Yachts", "YACHTS"));
		const listing = await app.prisma.listing.create({
			data: {
				title: "Sunseeker 88",
				slug: "sunseeker-88",
				publicRef: "TEST-1",
				description: "A motor yacht used by the tests.",
				category: "YACHTS",
				assetType: "MOTOR_YACHT",
				offeringType: "SALE",
				approvalStatus: "APPROVED",
				publicationStatus: "LIVE",
				companyId,
				creatorId: owner.id,
			},
		});
		listingId = listing.id;
	});
	after(() => app?.stop());

	const enquire = (body: object) =>
		app.request("POST", "/api/leads", null, { listingId, customerName: "Layla", ...body });

	it("reach the listing's company and nobody else", async () => {
		const res = await enquire({ customerEmail: "layla@example.test", message: "Is it available?" });
		assert.equal(res.status, 201, JSON.stringify(res.body));
		const lead = await app.prisma.lead.findFirstOrThrow({ where: { listingId } });
		assert.equal(lead.companyId, owner.companyId);
		assert.equal((await app.request("GET", `/api/leads/${lead.id}`, owner)).status, 200);
		assert.equal((await app.request("GET", `/api/leads/${lead.id}`, rival)).status, 403);
		const list = await app.request("GET", "/api/leads", rival);
		assert.ok(!JSON.stringify(list.body).includes(lead.id));
	});

	it("need a phone number or an email address", async () => {
		assert.equal((await enquire({})).status, 400);
	});

	it("cannot be sent for a listing that was deleted", async () => {
		await app.prisma.listing.update({ where: { id: listingId }, data: { publicationStatus: "DELETED" } });
		const res = await enquire({ customerEmail: "layla@example.test" });
		assert.equal(res.status, 410);
	});
});
