import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { getDevelopers } from "../listings/developers.js";
import { getAlertThresholds } from "../notifications/alerts.js";
import { COMPONENT_LABELS } from "../scoring/quality.service.js";
import { recalculateAllScores } from "../scoring/scoring.service.js";
import { VISIBILITY_COMPONENT_LABELS } from "../scoring/visibility.service.js";

// ─── Configuration ────────────────────────────────────────────

const latestGlobalRules = async <T extends { component: string; version: number }>(rows: T[]) => {
	const byComponent = new Map<string, T>();
	for (const r of rows.sort((a, b) => b.version - a.version)) {
		if (!byComponent.has(r.component)) byComponent.set(r.component, r);
	}
	return [...byComponent.values()];
};

export const getConfiguration = async () => {
	const [quality, ranking, history, alerts, developers] = await Promise.all([
		prisma.qualityRule.findMany({ where: { category: null } }),
		prisma.rankRule.findMany({ where: { category: null } }),
		prisma.auditLog.findMany({
			where: { action: { startsWith: "config." } },
			orderBy: { createdAt: "desc" },
			take: 20,
			include: { actor: { select: { name: true } } },
		}),
		getAlertThresholds(),
		getDevelopers(),
	]);
	const q = await latestGlobalRules(quality);
	const r = await latestGlobalRules(ranking);
	return {
		alerts,
		developers,
		quality: q
			.map((rule) => ({
				component: rule.component,
				label: COMPONENT_LABELS[rule.component] ?? rule.component,
				maxPoints: rule.maxPoints,
				isActive: rule.isActive,
				version: rule.version,
				checks: rule.checks,
			}))
			.sort((a, b) => b.maxPoints - a.maxPoints),
		ranking: r
			.map((rule) => ({
				component: rule.component,
				label: VISIBILITY_COMPONENT_LABELS[rule.component] ?? rule.component,
				weight: Math.round(rule.weight * 1000) / 10,
				isActive: rule.isActive,
				version: rule.version,
			}))
			.sort((a, b) => b.weight - a.weight),
		history: history.map((h) => ({
			at: h.createdAt,
			actor: h.actor.name,
			action: h.action,
			reason: h.reason,
			previousValue: h.previousValue,
			newValue: h.newValue,
		})),
	};
};

type QualityInput = { component: string; maxPoints: number; isActive: boolean };
type RankingInput = { component: string; weight: number; isActive: boolean };

export const updateQualityConfig = async (components: QualityInput[], reason: string, actorId: string) => {
	if (!reason?.trim()) throw new AppError("A reason is required to change scoring rules.", 400);
	const current = await latestGlobalRules(await prisma.qualityRule.findMany({ where: { category: null } }));
	const byComponent = new Map(current.map((r) => [r.component, r]));
	if (components.some((c) => !byComponent.has(c.component))) throw new AppError("Unknown quality component.", 400);
	if (!components.some((c) => c.isActive && c.maxPoints > 0)) {
		throw new AppError("At least one quality component must be active.", 400);
	}
	const version = Math.max(...current.map((r) => r.version)) + 1;

	await prisma.$transaction([
		prisma.qualityRule.updateMany({
			where: { category: null },
			data: { isActive: false },
		}),
		...components.map((c) => {
			const old = byComponent.get(c.component);
			return prisma.qualityRule.create({
				data: {
					component: c.component,
					maxPoints: c.maxPoints,
					weight: c.maxPoints / 100,
					isActive: c.isActive,
					version,
					checks: old?.checks as Prisma.InputJsonValue,
				},
			});
		}),
		prisma.auditLog.create({
			data: {
				actorId,
				action: "config.quality_rules_changed",
				entityType: "configuration",
				entityId: "quality_rules",
				previousValue: current.map((r) => ({
					component: r.component,
					maxPoints: r.maxPoints,
					isActive: r.isActive,
				})),
				newValue: components,
				reason: reason.trim(),
			},
		}),
	]);
	const recalculated = await recalculateAllScores();
	return { version, recalculated };
};

export const updateRankingConfig = async (components: RankingInput[], reason: string, actorId: string) => {
	if (!reason?.trim()) throw new AppError("A reason is required to change ranking rules.", 400);
	const current = await latestGlobalRules(await prisma.rankRule.findMany({ where: { category: null } }));
	const known = new Set(current.map((r) => r.component));
	if (components.some((c) => !known.has(c.component))) throw new AppError("Unknown ranking component.", 400);
	const activeTotal = components.filter((c) => c.isActive).reduce((s, c) => s + c.weight, 0);
	if (Math.round(activeTotal) !== 100) {
		throw new AppError(`Active weights must add up to 100% (currently ${Math.round(activeTotal * 10) / 10}%).`, 400);
	}
	const version = Math.max(...current.map((r) => r.version)) + 1;

	await prisma.$transaction([
		prisma.rankRule.updateMany({
			where: { category: null },
			data: { isActive: false },
		}),
		...components.map((c) =>
			prisma.rankRule.create({
				data: {
					component: c.component,
					weight: c.weight / 100,
					isActive: c.isActive,
					version,
				},
			}),
		),
		prisma.auditLog.create({
			data: {
				actorId,
				action: "config.ranking_rules_changed",
				entityType: "configuration",
				entityId: "ranking_rules",
				previousValue: current.map((r) => ({
					component: r.component,
					weight: r.weight * 100,
					isActive: r.isActive,
				})),
				newValue: components,
				reason: reason.trim(),
			},
		}),
	]);
	const recalculated = await recalculateAllScores();
	return { version, recalculated };
};
