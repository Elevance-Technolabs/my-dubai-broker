import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import { DatabasePool } from "./pool.js";

/** The one database client. */
export const prisma = new PrismaClient({
	adapter: new PrismaPg(new DatabasePool(process.env.DATABASE_URL, Number(process.env.DATABASE_POOL_SIZE) || 10)),
	// Every query in full is slow to print; set PRISMA_LOG_QUERIES=true to see them.
	log: process.env.PRISMA_LOG_QUERIES === "true" ? ["query", "info", "warn", "error"] : ["warn", "error"],
	// Prisma's defaults (2s to start, 5s to finish) are too tight for the
	// free hosting tier and a remote database.
	transactionOptions: { maxWait: 10_000, timeout: 20_000 },
});
