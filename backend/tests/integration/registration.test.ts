import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { type Caller, startTestApp, type TestApp } from "../support/app.js";

const APPLICATION = {
	category: "CARS",
	name: "New Motors",
	description: "Dealer in collector cars.",
	address: "Al Quoz, Dubai",
	contactEmail: "hello@example.test",
	contactPhone: "+971500000000",
	languages: ["English"],
	ownerEmail: "founder@example.test",
	password: "Founder-passw0rd",
};

const CAR_DEALER_DOCUMENTS = ["emiratesId", "passport", "showroomRegistration", "carDealerLicense", "carTradeLicense"];

describe("company registration", () => {
	let app: TestApp;
	let admin: Caller;

	before(async () => {
		app = await startTestApp();
		admin = await app.signIn("super_admin");
	});
	after(() => app?.stop());

	/** Uploads the documents a car dealer must send, then applies. */
	const register = async (changes: object = {}) => {
		const documents = await Promise.all(
			CAR_DEALER_DOCUMENTS.map(async (name) => {
				const file = { fileName: "document.pdf", contentType: "application/pdf", size: 1000 };
				const { body } = await app.request("POST", "/api/uploads/public/presign", null, file);
				return [`${name}UploadId`, body.data.uploadId];
			}),
		);
		return app.request("POST", "/api/companies/onboarding", null, {
			...APPLICATION,
			...Object.fromEntries(documents),
			...changes,
		});
	};
	const signIn = () =>
		app.request("POST", "/api/auth/sign-in/email", null, {
			email: APPLICATION.ownerEmail,
			password: APPLICATION.password,
		});

	it("names the fields that are wrong and creates nothing", async () => {
		const res = await register({ name: "", ownerEmail: "not-an-email" });
		assert.equal(res.status, 400);
		assert.deepEqual(res.body.errors.map((error: { field: string }) => error.field).sort(), ["name", "ownerEmail"]);
		assert.equal(await app.prisma.company.count(), 0);
	});

	it("goes from application to confirmed email to approval", async () => {
		const application = await register();
		assert.ok(application.body.success, JSON.stringify(application.body));
		assert.equal((await signIn()).status, 403, "the email must be confirmed first");

		const saved = await app.prisma.verification.findFirstOrThrow({
			where: { identifier: { contains: APPLICATION.ownerEmail } },
			orderBy: { createdAt: "desc" },
		});
		const otp = saved.value.slice(0, 6);
		const email = APPLICATION.ownerEmail;
		assert.equal((await app.request("POST", "/api/auth/email-otp/verify-email", null, { email, otp })).status, 200);

		const token = (await signIn()).headers.get("set-auth-token");
		assert.ok(token, "signed in");
		const company = await app.prisma.company.findUniqueOrThrow({ where: { name: APPLICATION.name } });
		const owner = { id: "", token, companyId: company.id };
		assert.equal(company.status, "SUBMITTED");
		const listing = {
			title: "Porsche 911 GT3",
			description: "One owner, full service history.",
			category: "CARS",
			assetType: "SPORTS_CAR",
			offeringType: "SALE",
		};
		assert.equal((await app.request("POST", "/api/listings", owner, listing)).status, 403, "not approved yet");

		const decision = await app.request("PATCH", `/api/admin/companies/${company.id}/status`, admin, {
			status: "APPROVED",
			reason: "Documents verified",
		});
		assert.equal(decision.status, 200, JSON.stringify(decision.body));
		const photoUploadIds = await Promise.all(Array.from({ length: 5 }, () => app.upload(owner, "listing-photo")));
		assert.equal((await app.request("POST", "/api/listings", owner, { ...listing, photoUploadIds })).status, 201);
	});

	it("needs the documents of the chosen category", async () => {
		const res = await register({ ownerEmail: "other@example.test", name: "No Papers", passportUploadId: undefined });
		assert.equal(res.status, 400);
		assert.match(res.body.message, /Passport is required/);
	});

	it("refuses an email that already has an account", async () => {
		assert.equal((await register({ name: "Second Motors" })).status, 409);
		assert.equal(await app.prisma.company.count({ where: { name: "Second Motors" } }), 0);
	});
});
