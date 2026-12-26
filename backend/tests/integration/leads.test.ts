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

	it("can be handed to an agent, who is told about it", async () => {
		const manager = await app.signIn("company_manager", owner.companyId as string);
		const agent = await app.signIn("agent", owner.companyId as string);
		const lead = await app.prisma.lead.findFirstOrThrow({ where: { listingId } });
		const assign = (caller: Caller, to: Caller) =>
			app.request("POST", `/api/leads/${lead.id}/assign`, caller, { assigneeId: to.id });
		const openAlerts = (user: Caller) =>
			app.prisma.notification.findMany({
				where: { userId: user.id, dedupeKey: { startsWith: `lead:${lead.id}:` }, resolvedAt: null },
			});

		assert.equal((await app.request("GET", `/api/leads/${lead.id}`, agent)).status, 403);
		assert.equal((await assign(agent, agent)).status, 403, "an agent cannot take a lead");
		assert.equal((await assign(manager, rival)).status, 400, "a lead stays in the company");
		assert.equal((await assign(manager, owner)).status, 403, "a manager chooses an agent or themselves");

		assert.equal((await assign(manager, agent)).status, 200);
		assert.equal((await app.request("GET", `/api/leads/${lead.id}`, agent)).status, 200);
		assert.deepEqual(
			(await openAlerts(agent)).map((alert) => alert.type),
			["lead_assigned"],
		);

		assert.equal((await assign(manager, manager)).status, 200);
		assert.equal((await openAlerts(agent)).length, 0, "the alert closes when the lead moves on");
		assert.equal((await openAlerts(manager)).length, 0, "taking a lead yourself needs no alert");
	});

	it("start with the agent who created the listing, otherwise with nobody", async () => {
		const companyId = owner.companyId as string;
		const agent = await app.signIn("agent", companyId);
		const manager = await app.signIn("company_manager", companyId);
		const enquiryOnListingOf = async (creator: Caller) => {
			await app.prisma.listing.update({ where: { id: listingId }, data: { creatorId: creator.id } });
			const res = await enquire({ customerEmail: `${creator.id}@example.test` });
			assert.equal(res.status, 201, JSON.stringify(res.body));
			return app.prisma.lead.findFirstOrThrow({ where: { customerEmail: `${creator.id}@example.test` } });
		};
		const wasTold = async (user: Caller, leadId: string) =>
			(await app.prisma.notification.count({ where: { userId: user.id, dedupeKey: `lead:${leadId}:new` } })) === 1;

		assert.equal((await enquiryOnListingOf(owner)).assignedToId, null);

		const onManagers = await enquiryOnListingOf(manager);
		assert.equal(onManagers.assignedToId, null);
		assert.ok(await wasTold(manager, onManagers.id), "the manager hears about it");
		assert.ok(await wasTold(owner, onManagers.id), "and so does the owner");

		const onAgents = await enquiryOnListingOf(agent);
		assert.equal(onAgents.assignedToId, agent.id);
		assert.ok(await wasTold(agent, onAgents.id));

		const left = await app.request("POST", `/api/companies/me/users/${agent.id}/deactivate`, owner, {});
		assert.equal(left.status, 200, JSON.stringify(left.body));
		const after = await app.prisma.lead.findUniqueOrThrow({ where: { id: onAgents.id } });
		assert.equal(after.assignedToId, null, "an agent who leaves is no longer assigned");
	});

	it("cannot be sent for a listing that was deleted", async () => {
		await app.prisma.listing.update({ where: { id: listingId }, data: { publicationStatus: "DELETED" } });
		const res = await enquire({ customerEmail: "layla@example.test" });
		assert.equal(res.status, 410);
	});
});
