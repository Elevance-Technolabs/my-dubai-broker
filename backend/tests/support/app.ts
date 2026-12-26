import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { mock } from "node:test";
import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type { CompanyCategory, UserRole } from "../../generated/prisma/enums.js";

const PASSWORD = "Test-only-passw0rd";
const MIGRATIONS = new URL("../../prisma/migrations/", import.meta.url);

type Reply = {
	status: number;
	headers: Headers;
	// biome-ignore lint/suspicious/noExplicitAny: each test reads the fields it expects.
	body: any;
};
export type Caller = { id: string; token: string; companyId: string | null };

/**
 * The real API on a throwaway in-memory PostgreSQL. File storage is replaced:
 * every upload counts as delivered. The live database is never used.
 */
export const startTestApp = async () => {
	const db = await PGlite.create();
	const folders = (await readdir(MIGRATIONS, { withFileTypes: true })).filter((entry) => entry.isDirectory());
	for (const { name } of folders.sort((a, b) => a.name.localeCompare(b.name))) {
		await db.exec(await readFile(new URL(`${name}/migration.sql`, MIGRATIONS), "utf8"));
	}
	const sockets = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
	await sockets.start();
	process.env.DATABASE_URL = `postgresql://postgres:postgres@${sockets.getServerConn()}/postgres?sslmode=disable`;

	// Loaded only now, so that they connect to the database above.
	const { prisma } = await import("../../src/prisma/client.js");
	const { hashPassword } = await import("../../src/lib/password.js");
	const { default: app } = await import("../../src/app.js");

	mock.method(S3Client.prototype, "send", async (command: unknown) => {
		if (!(command instanceof HeadObjectCommand)) return {};
		const upload = await prisma.upload.findFirstOrThrow({ where: { key: command.input.Key } });
		return { ContentLength: upload.size, ContentType: upload.contentType };
	});

	const server = app.listen(0, "127.0.0.1");
	await new Promise((resolve) => server.once("listening", resolve));
	const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

	const request = async (
		method: string,
		path: string,
		caller?: Caller | null,
		body?: unknown,
		headers: Record<string, string> = {},
	): Promise<Reply> => {
		const res = await fetch(base + path, {
			method,
			headers: {
				...headers,
				...(body === undefined ? {} : { "Content-Type": "application/json" }),
				...(caller ? { Authorization: `Bearer ${caller.token}` } : {}),
			},
			...(body === undefined ? {} : { body: JSON.stringify(body) }),
		});
		const text = await res.text();
		const isJson = res.headers.get("content-type")?.includes("json");
		return { status: res.status, headers: res.headers, body: isJson ? JSON.parse(text) : text };
	};

	const createCompany = async (name: string, category: CompanyCategory = "CARS") =>
		(await prisma.company.create({ data: { name, category, status: "APPROVED" } })).id;

	/** Adds a confirmed user and signs in through the real sign-in route. */
	const signIn = async (role: UserRole, companyId: string | null = null): Promise<Caller> => {
		const id = randomUUID();
		const email = `${role}-${id}@example.test`;
		await prisma.user.create({
			data: {
				id,
				email,
				name: `Test ${role}`,
				emailVerified: true,
				role,
				companyId,
				accounts: {
					create: {
						id: randomUUID(),
						accountId: id,
						providerId: "credential",
						password: await hashPassword(PASSWORD),
					},
				},
			},
		});
		const res = await request("POST", "/api/auth/sign-in/email", null, { email, password: PASSWORD });
		const token = res.headers.get("set-auth-token");
		if (!token) throw new Error(`Sign-in failed: ${res.status} ${JSON.stringify(res.body)}`);
		return { id, token, companyId };
	};

	const upload = async (caller: Caller, uploadContext: string, contentType = "image/jpeg"): Promise<string> => {
		const file = { fileName: "file", contentType, size: 1000, uploadContext };
		const res = await request("POST", "/api/uploads/presign", caller, file);
		if (!res.body.success) throw new Error(`Upload failed: ${JSON.stringify(res.body)}`);
		return res.body.data.uploadId;
	};

	const stop = async () => {
		server.closeAllConnections();
		await new Promise((resolve) => server.close(resolve));
		await prisma.$disconnect();
		await sockets.stop();
		await db.close();
		mock.restoreAll();
	};

	return { prisma, request, createCompany, signIn, upload, stop };
};

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;
