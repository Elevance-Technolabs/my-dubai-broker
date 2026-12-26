import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { type Caller, startTestApp, type TestApp } from "../support/app.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

const CAR = {
	title: "Ferrari SF90 Stradale",
	description: "Delivery mileage, full service history and warranty.",
	category: "CARS",
	assetType: "SPORTS_CAR",
	offeringType: "SALE",
	salePrice: 1_950_000,
	city: "Dubai",
};

describe("listings", () => {
	let app: TestApp;
	let admin: Caller;
	let owner: Caller;
	let rival: Caller;
	let agent: Caller;

	before(async () => {
		app = await startTestApp();
		const company = await app.createCompany("Test Motors");
		admin = await app.signIn("super_admin");
		owner = await app.signIn("company_owner", company);
		agent = await app.signIn("agent", company);
		rival = await app.signIn("company_owner", await app.createCompany("Rival Motors"));
	});
	after(() => app?.stop());

	const photos = (caller: Caller, count = 5) =>
		Promise.all(Array.from({ length: count }, () => app.upload(caller, "listing-photo")));

	const createCar = async (caller = owner, extra: object = {}): Promise<string> => {
		const body = { ...CAR, ...extra, photoUploadIds: await photos(caller) };
		const res = await app.request("POST", "/api/listings", caller, body);
		assert.equal(res.status, 201, JSON.stringify(res.body));
		return res.body.data.id;
	};
	const act = (id: string, action: string, caller = owner) =>
		app.request("POST", `/api/listings/${id}/${action}`, caller, {});
	const decide = (id: string, body: object, caller = admin) =>
		app.request("PATCH", `/api/listings/${id}/approval`, caller, body);
	const isPublic = async (id: string) => (await app.request("GET", `/api/listings/public/${id}`)).status === 200;
	const publish = async () => {
		const id = await createCar();
		assert.equal((await act(id, "submit")).status, 200);
		assert.equal((await decide(id, { status: "APPROVED" })).status, 200);
		return id;
	};

	it("goes from draft to review to the website", async () => {
		const id = await createCar();
		assert.equal(await isPublic(id), false, "a draft is not public");
		await act(id, "submit");
		assert.equal(await isPublic(id), false, "a submitted listing is not public");
		await decide(id, { status: "APPROVED" });
		assert.equal(await isPublic(id), true);

		const list = await app.request("GET", "/api/listings/public?category=CARS");
		assert.ok(JSON.stringify(list.body.data).includes(id), "it is in the public list");
		const row = await app.prisma.listing.findUniqueOrThrow({ where: { id } });
		assert.equal(row.publicationStatus, "LIVE");
		assert.equal(row.photoUrls.length, 5);
	});

	it("shows the agent's number only when the company asks and the platform allows it", async () => {
		const agentFields = { primaryName: "Sara Khan", primaryEmail: "sara@example.test", primaryPhone: "+971501234567" };
		const id = await createCar(owner, agentFields);
		await act(id, "submit");
		await decide(id, { status: "APPROVED" });
		const onWebsite = async () => {
			const { data } = (await app.request("GET", `/api/listings/public/${id}`)).body;
			const list = await app.request("GET", "/api/listings/public?limit=100");
			const text = JSON.stringify([data, list.body.data]);
			return {
				agentPhone: data.agentPhone,
				leaks: Object.values(agentFields).filter((v) => text.includes(v)),
			};
		};
		const setBlocked = (blocked: unknown, caller: Caller) =>
			app.request("PATCH", `/api/listings/${id}/agent-phone`, caller, { blocked });

		assert.deepEqual(await onWebsite(), { agentPhone: null, leaks: [] }, "hidden until the company asks");

		await app.request("PUT", `/api/listings/${id}`, owner, { showPrimaryPhone: true });
		assert.equal((await onWebsite()).agentPhone, null, "asking for it on a live listing waits for review");
		assert.equal((await act(id, "changes/approve", admin)).status, 200);
		const shown = await onWebsite();
		assert.deepEqual(shown.agentPhone, "+971501234567");
		assert.deepEqual(shown.leaks, ["+971501234567"], "the name and email are never public");

		for (const caller of [owner, agent, rival]) assert.equal((await setBlocked(true, caller)).status, 403);
		assert.equal((await setBlocked("yes", admin)).status, 400);
		assert.equal((await setBlocked(true, admin)).status, 200);
		assert.deepEqual(await onWebsite(), { agentPhone: null, leaks: [] }, "hidden by the platform");

		await app.request("PUT", `/api/listings/${id}`, owner, { showPrimaryPhone: true, primaryPhoneBlocked: false });
		assert.equal((await onWebsite()).agentPhone, null, "the company cannot undo it");
		const own = await app.request("GET", `/api/listings/${id}`, owner);
		assert.equal(own.body.data.contact.phoneBlocked, true, "the company sees that it is hidden");

		assert.equal((await setBlocked(false, admin)).status, 200);
		assert.equal((await onWebsite()).agentPhone, "+971501234567");
		const log = await app.prisma.auditLog.count({
			where: { entityId: id, action: { startsWith: "listing.agent_phone" } },
		});
		assert.equal(log, 2);
	});

	it("is found by its public reference, in any case", async () => {
		const id = await publish();
		const { publicRef } = await app.prisma.listing.findUniqueOrThrow({ where: { id } });
		const found = await app.request("GET", `/api/listings/public/${publicRef.toLowerCase()}`);
		assert.equal(found.body.data.id, id);
		await act(id, "sold-out");
		assert.equal((await app.request("GET", `/api/listings/public/${publicRef}`)).status, 404);
	});

	it("narrows the public list by brand, area, type and offering", async () => {
		const id = await publish();
		await app.prisma.listing.update({
			where: { id },
			data: {
				area: "Al Quoz Industrial",
				carListing: {
					upsert: {
						create: { make: "Ferrari", model: "SF90", year: 2024, condition: "New" },
						update: { make: "Ferrari" },
					},
				},
			},
		});
		const finds = async (query: string) => {
			const { data } = (await app.request("GET", `/api/listings/public?limit=100&${query}`)).body;
			return data.listings.some((listing: { id: string }) => listing.id === id);
		};
		for (const query of ["brand=ferrari", "area=al quoz", "assetType=SUV,SPORTS_CAR", "offeringType=SALE"]) {
			assert.equal(await finds(query), true, query);
		}
		for (const query of ["brand=Bentley", "area=Palm Jumeirah", "assetType=SUV", "offeringType=CHARTER"]) {
			assert.equal(await finds(query), false, query);
		}
	});

	it("filters the public list by price, size, year, features and brand", async () => {
		const companyId = await app.createCompany("Filter Test", "REAL_ESTATE");
		const creatorId = (await app.signIn("company_owner", companyId)).id;
		const live = { description: "A quiet home.", companyId, creatorId, approvalStatus: "APPROVED" } as const;
		const add = async (ref: string, data: object) => {
			const names = { title: ref, slug: ref, publicRef: ref, offeringType: "SALE" };
			await app.prisma.listing.create({ data: { ...live, ...names, publicationStatus: "LIVE", ...data } as never });
		};
		const home = (details: object) => ({ create: { propertyType: "Villa", ...details } });
		const estate = { category: "REAL_ESTATE", assetType: "VILLA" };
		await add("F-VILLA", {
			...estate,
			title: "Quartz Villa",
			area: "Palm Jumeirah",
			salePrice: 10_000_000,
			realEstateListing: home({ bedrooms: 5, builtUpArea: 8000, outdoor: ["Infinity pool"], views: ["Sea"] }),
		});
		await add("F-HIDDEN", {
			...estate,
			salePrice: 10_000_000,
			priceOnRequest: true,
			realEstateListing: home({ bedrooms: 2, communityFeatures: ["Research park"] }),
		});
		const jet = { create: { manufacturer: "Dassault", model: "Falcon 8X", year: 2015, rangeNm: 6450 } };
		await add("F-JET", {
			category: "PRIVATE_AVIATION",
			assetType: "JET",
			currency: "USD",
			salePrice: 10_000_000,
			privateAviationListing: jet,
		});
		await add("F-YACHT", {
			category: "YACHTS",
			assetType: "SUPER_YACHT",
			offeringType: "CHARTER",
			dailyRate: 90_000,
			yachtListing: { create: { builder: "Riva", model: "Corsaro", year: 2015, lengthFt: 102.5 } },
		});

		const find = async (query: string) => {
			const { status, body } = await app.request("GET", `/api/listings/public?limit=100&${query}`);
			assert.equal(status, 200, query);
			const refs = body.data.listings.map((listing: { publicRef: string }) => listing.publicRef);
			return refs.filter((ref: string) => ref.startsWith("F-")).sort();
		};
		const cases: [string, string[]][] = [
			["minPrice=9000000&maxPrice=11000000", ["F-VILLA"]],
			// USD 10 million is AED 36.7 million.
			["minPrice=36000000&maxPrice=37000000", ["F-JET"]],
			["maxPrice=90000", ["F-YACHT"]],
			["minBedrooms=5", ["F-VILLA"]],
			["minSize=7000&maxSize=8000", ["F-VILLA"]],
			["maxSize=7999", []],
			["features=pool", ["F-VILLA"]],
			["features=pool,seaView", ["F-VILLA"]],
			["features=pool,gym", []],
			["minYear=2015&maxYear=2015", ["F-JET", "F-YACHT"]],
			["minLength=100", ["F-YACHT"]],
			["minRange=6000", ["F-JET"]],
			["brand=Riva,Dassault", ["F-JET", "F-YACHT"]],
			["search=palm jumeirah villas", ["F-VILLA"]],
			["search=falcon 2015", ["F-JET"]],
			["search=super yachts for charter", ["F-YACHT"]],
			["search=quartz falcon", []],
			["search=%25", ["F-HIDDEN", "F-JET", "F-VILLA", "F-YACHT"]],
		];
		for (const [query, expected] of cases) assert.deepEqual(await find(query), expected, query);

		const brands = await app.request("GET", "/api/listings/public/brands?category=PRIVATE_AVIATION");
		assert.deepEqual(brands.body.data, ["Dassault"]);
		for (const query of ["?minBedrooms=2.5", "?minPrice=-1", "?maxYear=99999999999999"]) {
			assert.equal((await app.request("GET", `/api/listings/public${query}`)).status, 400, query);
		}
		assert.equal((await app.request("GET", "/api/listings/public/brands?category=X")).status, 400);
	});

	it("lists a company's own listings", async () => {
		const id = await createCar();
		for (const path of ["/api/listings", "/api/listings/my-listings"]) {
			const { data } = (await app.request("GET", `${path}?limit=100`, owner)).body;
			assert.ok(data.listings.some((listing: { id: string }) => listing.id === id));
			assert.equal(data.pagination.total, data.listings.length);
		}
		assert.deepEqual((await app.request("GET", "/api/listings", rival)).body.data.listings, []);
	});

	it("pages, searches and counts a company's own listings", async () => {
		const company = await app.signIn("company_owner", await app.createCompany("Paging Cars", "CARS"));
		const ids: string[] = [];
		for (const title of ["Paging one", "Paging two", "Paging three"]) ids.push(await createCar(company, { title }));
		await act(ids[0] as string, "submit", company);
		await app.request("DELETE", `/api/listings/${ids[1]}`, company, {});
		const list = async (query: string, path = "/api/listings") => {
			const { data } = (await app.request("GET", `${path}?${query}`, company)).body;
			return { titles: data.listings.map((l: { title: string }) => l.title), ...data };
		};

		const first = await list("state=ACTIVE&limit=1");
		assert.deepEqual(first.titles, ["Paging three"]);
		assert.deepEqual(first.pagination, { total: 2, page: 1, limit: 1, totalPages: 2 });
		assert.deepEqual((await list("state=ACTIVE&limit=1&page=2")).titles, ["Paging one"]);
		assert.deepEqual((await list("state=PENDING", "/api/listings/my-listings")).titles, ["Paging one"]);

		const found = await list("state=DELETED&search=TWO");
		assert.deepEqual(found.titles, ["Paging two"]);
		const { ACTIVE, DRAFT, PENDING, LIVE, DELETED } = found.counts;
		assert.deepEqual(
			{ ACTIVE, DRAFT, PENDING, LIVE, DELETED },
			{ ACTIVE: 2, DRAFT: 1, PENDING: 1, LIVE: 0, DELETED: 1 },
		);
	});

	it("edits a draft straight away", async () => {
		const id = await createCar();
		const res = await app.request("PUT", `/api/listings/${id}`, owner, {
			title: "Ferrari 296 GTB",
			salePrice: 1_200_000,
		});
		assert.equal(res.status, 200, JSON.stringify(res.body));
		const row = await app.prisma.listing.findUniqueOrThrow({ where: { id } });
		assert.equal(row.title, "Ferrari 296 GTB");
		assert.equal(Number(row.salePrice), 1_200_000);
	});

	it("holds the edit of a live listing until it is approved", async () => {
		const id = await publish();
		const titleNow = async () => (await app.request("GET", `/api/listings/public/${id}`)).body.data.title;
		await app.request("PUT", `/api/listings/${id}`, owner, { title: "Ferrari Purosangue" });
		assert.equal(await titleNow(), CAR.title, "visitors still see the approved version");
		assert.equal((await act(id, "changes/approve", admin)).status, 200);
		assert.equal(await titleNow(), "Ferrari Purosangue");
	});

	it("needs a review again after it was unpublished", async () => {
		const id = await publish();
		assert.equal((await act(id, "unpublish")).status, 200);
		assert.equal(await isPublic(id), false);
		assert.equal((await act(id, "republish")).status, 200);
		assert.equal(await isPublic(id), false, "not back before the review");
		await decide(id, { status: "APPROVED" });
		assert.equal(await isPublic(id), true);
	});

	it("leaves the website when sold out", async () => {
		const id = await publish();
		assert.equal((await act(id, "sold-out")).status, 200);
		assert.equal(await isPublic(id), false);
	});

	it("is taken off the website when deleted, and its record is kept", async () => {
		const id = await publish();
		assert.equal((await app.request("DELETE", `/api/listings/${id}`, owner, { reason: "Sold privately" })).status, 200);
		assert.equal(await isPublic(id), false);
		const row = await app.prisma.listing.findUniqueOrThrow({ where: { id } });
		assert.equal(row.publicationStatus, "DELETED");
		assert.equal(await app.prisma.auditLog.count({ where: { entityId: id, action: "listing.deleted" } }), 1);
		assert.equal((await app.request("PUT", `/api/listings/${id}`, owner, { title: "Back again" })).status, 400);
	});

	it("cannot be rejected without a reason", async () => {
		const id = await createCar();
		await act(id, "submit");
		assert.equal((await decide(id, { status: "REJECTED" })).status, 400);
		assert.equal((await decide(id, { status: "REJECTED", rejectionReason: "Blurred photos" })).status, 200);
	});

	it("is closed to other companies", async () => {
		const id = await createCar();
		const answers = await Promise.all([
			app.request("GET", `/api/listings/${id}`, rival),
			app.request("PUT", `/api/listings/${id}`, rival, { title: "Taken over" }),
			app.request("DELETE", `/api/listings/${id}`, rival, {}),
			act(id, "submit", rival),
			act(id, "unpublish", rival),
		]);
		assert.deepEqual(
			answers.map((res) => res.status),
			[403, 403, 403, 403, 403],
		);
	});

	it("can be approved by platform staff only", async () => {
		const id = await createCar();
		await act(id, "submit");
		assert.equal((await decide(id, { status: "APPROVED" }, owner)).status, 403);
		const reviewer = await app.signIn("platform_reviewer");
		assert.equal((await decide(id, { status: "APPROVED" }, reviewer)).status, 403, "not assigned to this reviewer");
		await app.request("PATCH", `/api/listings/${id}/reviewer`, admin, { reviewerId: reviewer.id });
		assert.equal((await decide(id, { status: "APPROVED" }, reviewer)).status, 200);
	});

	it("gives agents only what their role allows", async () => {
		const id = await createCar(agent);
		assert.equal((await act(id, "submit", agent)).status, 403);
		assert.equal((await app.request("DELETE", `/api/listings/${id}`, agent, {})).status, 403);
	});

	it("must be in the company's own category", async () => {
		const res = await app.request("POST", "/api/listings", owner, {
			...CAR,
			category: "YACHTS",
			assetType: "MOTOR_YACHT",
			photoUploadIds: await photos(owner),
		});
		assert.equal(res.status, 403);
	});

	it("needs five photos and valid fields", async () => {
		const few = await app.request("POST", "/api/listings", owner, { ...CAR, photoUploadIds: await photos(owner, 2) });
		assert.equal(few.status, 400);
		const bad = await app.request("POST", "/api/listings", owner, { ...CAR, title: "Car", salePrice: -5 });
		assert.equal(bad.status, 400);
		assert.deepEqual(
			bad.body.errors.map((error: { field: string }) => error.field),
			["title", "salePrice"],
		);
	});

	it("in Real Estate needs a permit that is still valid", async () => {
		const seller = await app.signIn("company_owner", await app.createCompany("Test Homes", "REAL_ESTATE"));
		const villa = async (expiresOn?: string) =>
			app.request("POST", "/api/listings", seller, {
				...CAR,
				category: "REAL_ESTATE",
				assetType: "VILLA",
				photoUploadIds: await photos(seller),
				...(expiresOn
					? {
							permit: {
								number: "PERMIT-1",
								expiresOn,
								documentUploadId: await app.upload(seller, "listing-permit", "application/pdf"),
							},
						}
					: {}),
			});
		assert.equal((await villa()).status, 400);
		assert.equal((await villa(inDays(-1))).status, 400);
		const res = await villa(inDays(60));
		assert.equal(res.status, 201, JSON.stringify(res.body));
		const id = res.body.data.id;
		await act(id, "submit", seller);
		await decide(id, { status: "APPROVED" });
		const shown = await app.request("GET", `/api/listings/public/${id}`);
		assert.equal(shown.status, 200);
		assert.ok(!JSON.stringify(shown.body).includes("PERMIT-1"), "the permit is never public");
	});
});
