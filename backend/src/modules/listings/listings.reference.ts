import { type CompanyCategory, Prisma } from "../../../generated/prisma/client.js";

const CATEGORY_PREFIX: Record<CompanyCategory, string> = {
	REAL_ESTATE: "RE",
	CARS: "CR",
	YACHTS: "YT",
	PRIVATE_AVIATION: "AV",
	COLLECTIBLES: "CL",
};

// Next number after the highest existing reference. Counting listings instead
// reused a number whenever a listing had been removed (unique-key crash).
export async function generatePublicRef(tx: Prisma.TransactionClient, category: CompanyCategory): Promise<string> {
	const prefix = `MDB-${CATEGORY_PREFIX[category] ?? "XX"}-`;
	const last = await tx.listing.findFirst({
		where: { publicRef: { startsWith: prefix } },
		orderBy: { publicRef: "desc" },
		select: { publicRef: true },
	});
	const lastSeq = last ? Number.parseInt(last.publicRef.slice(prefix.length), 10) || 0 : 0;
	return `${prefix}${String(lastSeq + 1).padStart(5, "0")}`;
}

export const isPublicRefClash = (error: unknown) =>
	error instanceof Prisma.PrismaClientKnownRequestError &&
	error.code === "P2002" &&
	JSON.stringify(error.meta ?? {}).includes("publicRef");
