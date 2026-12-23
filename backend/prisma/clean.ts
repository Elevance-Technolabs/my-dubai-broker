/**
 * Empties every table of the database in .env. There is no backup and no way back,
 * so the database's host must be named to confirm it is the right one:
 *
 *   WIPE=localhost pnpm db:clean
 */
import { prisma } from "../src/prisma/client.js";

const host = new URL(process.env.DATABASE_URL ?? "").hostname;

const main = async () => {
	if (process.env.WIPE !== host) {
		throw new Error(`Nothing was deleted. This empties the database on ${host}; to confirm, set WIPE=${host}.`);
	}
	const rows = await prisma.$queryRaw<Array<{ tablename: string }>>`
		SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
	`;
	const tables = rows.map(({ tablename }) => `"public"."${tablename}"`).join(", ");
	if (tables) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} CASCADE`);
	console.log(`Emptied ${rows.length} tables on ${host}.`);
};

main()
	.catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	})
	.finally(() => prisma.$disconnect());
