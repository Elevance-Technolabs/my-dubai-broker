import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Property developers offered in the Real Estate listing form's Developer
 * dropdown. The Super Admin maintains the list (Configuration). A company
 * that picks "Other" types a name that stays on that listing only; it is
 * never added to this list.
 */

const SETTING_KEY = "property_developers";
const MAX_DEVELOPERS = 300;
const MAX_NAME = 100;

export const DEFAULT_DEVELOPERS = [
	"Emaar",
	"DAMAC",
	"Nakheel",
	"Sobha",
	"Meraas",
	"Aldar",
	"Azizi",
	"Danube",
	"Binghatti",
	"Ellington",
];

const sortNames = (names: string[]) => [...names].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));

export const getDevelopers = async (): Promise<string[]> => {
	const row = await prisma.platformSetting.findUnique({
		where: { key: SETTING_KEY },
	});
	const saved = Array.isArray(row?.value)
		? (row.value as unknown[]).filter((v): v is string => typeof v === "string")
		: null;
	return sortNames(saved ?? DEFAULT_DEVELOPERS);
};

export const updateDevelopers = async (names: string[], reason: string, actorId: string) => {
	if (!reason?.trim()) throw new AppError("A reason is required to change the developer list.", 400);
	const cleaned: string[] = [];
	const seen = new Set<string>();
	for (const raw of names) {
		const name = raw.trim().replace(/\s+/g, " ");
		if (!name) continue;
		if (name.length > MAX_NAME) throw new AppError(`Developer names must be at most ${MAX_NAME} characters.`, 400);
		const key = name.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		cleaned.push(name);
	}
	if (!cleaned.length) throw new AppError("Keep at least one developer in the list.", 400);
	if (cleaned.length > MAX_DEVELOPERS)
		throw new AppError(`The list can hold at most ${MAX_DEVELOPERS} developers.`, 400);

	const previous = await getDevelopers();
	const next = sortNames(cleaned);
	const added = next.filter((n) => !previous.includes(n));
	const removed = previous.filter((n) => !next.includes(n));
	if (!added.length && !removed.length) return next;

	await prisma.$transaction([
		prisma.platformSetting.upsert({
			where: { key: SETTING_KEY },
			create: { key: SETTING_KEY, value: next, updatedById: actorId },
			update: { value: next, updatedById: actorId },
		}),
		prisma.auditLog.create({
			data: {
				actorId,
				action: "config.developers_changed",
				entityType: "configuration",
				entityId: SETTING_KEY,
				previousValue: { removed },
				newValue: { added },
				reason: reason.trim(),
			},
		}),
	]);
	return next;
};
