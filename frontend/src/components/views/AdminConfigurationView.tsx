"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { SectionCard } from "@/components/admin/Cards";
import { PageHeader } from "@/components/admin/PageHeader";
import { PagedList } from "@/components/admin/Pagination";
import { Pill } from "@/components/admin/Pill";
import { ReasonModal } from "@/components/admin/ReasonModal";
import { Spinner } from "@/components/admin/Spinner";
import { auditChanges } from "@/lib/auditLabels";
import { cn } from "@/lib/utils/cn";
import { fmtGst, humanize } from "@/lib/utils/format";
import { AdminService } from "@/services/admin.service";
import type { AlertThresholds, Configuration, QualityRule, RankingRule } from "@/types/api/admin";

// A box the user has emptied holds "" until a number is typed.
type QualityRow = Omit<QualityRule, "maxPoints"> & { maxPoints: number | "" };
type RankRow = Omit<RankingRule, "weight"> & { weight: number | "" };

/**
 * Scoring and ranking rules (plan Sections 10–14). Every save creates a new
 * rule version, asks for a reason, is written to the audit log and
 * recalculates all listing scores — no deployment needed.
 */
export default function AdminConfigurationView() {
  const [config, setConfig] = useState<Configuration | null>(null);
  const [quality, setQuality] = useState<QualityRow[]>([]);
  const [ranking, setRanking] = useState<RankRow[]>([]);
  const [alerts, setAlerts] = useState<Record<keyof AlertThresholds, number | "">>({
    unassignedLeadMinutes: "",
    followUpGraceMinutes: "",
    reviewOverdueHours: "",
  });
  // Real Estate Developer dropdown list.
  const [developers, setDevelopers] = useState<string[]>([]);
  const [developerDraft, setDeveloperDraft] = useState("");
  const [saving, setSaving] = useState<"quality" | "ranking" | "alerts" | "developers" | null>(null);
  const [recalculating, setRecalculating] = useState(false);

  const load = useCallback(async () => {
    const res = await AdminService.getConfiguration();
    if (res.success && res.data) {
      setConfig(res.data);
      setQuality(res.data.quality);
      setRanking(res.data.ranking);
      if (res.data.alerts) setAlerts(res.data.alerts);
      if (res.data.developers) setDevelopers(res.data.developers);
    } else toast.error(res.error || "Failed to load configuration");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const qualityTotal = quality.filter((q) => q.isActive).reduce((s, q) => s + (Number(q.maxPoints) || 0), 0);
  const rankingTotal =
    Math.round(ranking.filter((r) => r.isActive).reduce((s, r) => s + (Number(r.weight) || 0), 0) * 10) / 10;
  const qualityChanged = config && JSON.stringify(quality) !== JSON.stringify(config.quality);
  const rankingChanged = config && JSON.stringify(ranking) !== JSON.stringify(config.ranking);
  const qualityError = quality.some(
    (q) => !Number.isInteger(Number(q.maxPoints)) || Number(q.maxPoints) < 0 || Number(q.maxPoints) > 100,
  )
    ? "Points must be whole numbers from 0 to 100."
    : qualityTotal <= 0
      ? "At least one active component needs points."
      : null;
  const rankingError = ranking.some(
    (r) => Number(r.weight) < 0 || Number(r.weight) > 100 || Number.isNaN(Number(r.weight)),
  )
    ? "Weights must be between 0 and 100."
    : Math.round(rankingTotal) !== 100
      ? `Active weights must add up to 100% (now ${rankingTotal}%).`
      : null;

  const alertsChanged = config?.alerts && JSON.stringify(alerts) !== JSON.stringify(config.alerts);
  const alertsError = ALERT_FIELDS.some((f) => {
    const v = alerts[f.key];
    return v === "" || !Number.isInteger(Number(v)) || Number(v) < f.min || Number(v) > f.max;
  })
    ? "Each threshold must be a whole number within its range."
    : null;

  const developersChanged = config?.developers && JSON.stringify(developers) !== JSON.stringify(config.developers);
  const addDeveloper = () => {
    const name = developerDraft.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (name.length > 100) {
      toast.error("Developer names must be at most 100 characters.");
      return;
    }
    if (developers.some((d) => d.toLowerCase() === name.toLowerCase())) {
      toast.error(`${name} is already in the list.`);
      return;
    }
    setDevelopers((list) => [...list, name].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })));
    setDeveloperDraft("");
  };

  const save = async (reason: string) => {
    if (saving === "developers") {
      const res = await AdminService.updateDevelopersConfig(developers, reason);
      if (!res.success) {
        toast.error(res.error || "Failed to save the developer list");
        return false;
      }
      toast.success("Developer list saved");
    } else if (saving === "alerts") {
      const res = await AdminService.updateAlertConfig(
        {
          unassignedLeadMinutes: Number(alerts.unassignedLeadMinutes),
          followUpGraceMinutes: Number(alerts.followUpGraceMinutes),
          reviewOverdueHours: Number(alerts.reviewOverdueHours),
        },
        reason,
      );
      if (!res.success) {
        toast.error(res.error || "Failed to save alert thresholds");
        return false;
      }
      toast.success("Alert thresholds saved");
    } else if (saving === "quality") {
      const res = await AdminService.updateQualityConfig(
        quality.map((q) => ({ component: q.component, maxPoints: Number(q.maxPoints), isActive: q.isActive })),
        reason,
      );
      if (!res.success) {
        toast.error(res.error || "Failed to save quality rules");
        return false;
      }
      toast.success(
        `Quality rules saved (version ${res.data?.version}); ${res.data?.recalculated?.listings ?? 0} listings recalculated`,
      );
    } else if (saving === "ranking") {
      const res = await AdminService.updateRankingConfig(
        ranking.map((r) => ({ component: r.component, weight: Number(r.weight), isActive: r.isActive })),
        reason,
      );
      if (!res.success) {
        toast.error(res.error || "Failed to save ranking rules");
        return false;
      }
      toast.success(`Ranking rules saved (version ${res.data?.version}); visibility recalculated`);
    }
    load();
    return true;
  };

  if (!config) return <Spinner />;

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title="Configuration"
        subtitle="Quality score and search visibility rules. Changes apply without a deployment and are fully audited."
        actions={
          <ActionButton
            className="h-10"
            disabled={recalculating}
            onClick={async () => {
              setRecalculating(true);
              const res = await AdminService.recalculateScores();
              setRecalculating(false);
              if (res.success) toast.success(`Recalculated ${res.data?.listings ?? 0} listings`);
              else toast.error(res.error || "Recalculation failed");
            }}
          >
            {recalculating ? "Recalculating..." : "Recalculate all scores"}
          </ActionButton>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <SectionCard
          title="Listing quality score"
          actions={<Pill tone={qualityTotal === 100 ? "green" : "amber"}>Total {qualityTotal} points</Pill>}
        >
          <p className="text-sm text-slate-600 mb-4">
            Points per component. Scores are scaled to 100, so a total other than 100 is allowed. Switch a component off
            to stop counting it.
          </p>
          <div className="space-y-3">
            {quality.map((q, i) => (
              <div
                key={q.component}
                className={cn(
                  "p-4 border",
                  q.isActive ? "border-gray-100" : "border-dashed border-gray-200 opacity-60",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-luxury-black">{q.label}</p>
                    <p className="text-xs text-slate-500">{q.checks.map((c) => c.label).join(" · ")}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={q.maxPoints}
                      onChange={(e) =>
                        setQuality((rows) =>
                          rows.map((r, j) =>
                            j === i
                              ? { ...r, maxPoints: e.target.value === "" ? ("" as const) : Number(e.target.value) }
                              : r,
                          ),
                        )
                      }
                      className="w-20 h-10 px-2 border border-gray-200 text-sm text-right"
                      aria-label={`${q.label} points`}
                    />
                    <Toggle
                      checked={q.isActive}
                      onChange={(v) => setQuality((rows) => rows.map((r, j) => (j === i ? { ...r, isActive: v } : r)))}
                      label={`${q.label} active`}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          {qualityError && <p className="text-xs text-red-500 mt-3">{qualityError}</p>}
          <div className="flex justify-between items-center mt-4">
            <span className="text-xs text-slate-500">Current version {Math.max(...quality.map((q) => q.version))}</span>
            <div className="flex gap-2">
              <ActionButton disabled={!qualityChanged} onClick={() => setQuality(config.quality)}>
                Undo
              </ActionButton>
              <ActionButton
                tone="dark"
                disabled={!qualityChanged || !!qualityError}
                onClick={() => setSaving("quality")}
              >
                Save quality rules
              </ActionButton>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Search visibility weights"
          actions={<Pill tone={Math.round(rankingTotal) === 100 ? "green" : "red"}>Total {rankingTotal}%</Pill>}
        >
          <p className="text-sm text-slate-600 mb-4">
            How much each factor counts toward organic search position. Active weights must add up to 100%. Sponsored
            placements never change these scores.
          </p>
          <div className="space-y-3">
            {ranking.map((r, i) => (
              <div
                key={r.component}
                className={cn(
                  "p-4 border",
                  r.isActive ? "border-gray-100" : "border-dashed border-gray-200 opacity-60",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium text-luxury-black">{r.label}</p>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={r.weight}
                        onChange={(e) =>
                          setRanking((rows) =>
                            rows.map((x, j) =>
                              j === i
                                ? { ...x, weight: e.target.value === "" ? ("" as const) : Number(e.target.value) }
                                : x,
                            ),
                          )
                        }
                        className="w-24 h-10 pl-2 pr-7 border border-gray-200 text-sm text-right"
                        aria-label={`${r.label} weight`}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>
                    </div>
                    <Toggle
                      checked={r.isActive}
                      onChange={(v) => setRanking((rows) => rows.map((x, j) => (j === i ? { ...x, isActive: v } : x)))}
                      label={`${r.label} active`}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          {rankingError && <p className="text-xs text-red-500 mt-3">{rankingError}</p>}
          <div className="flex justify-between items-center mt-4">
            <span className="text-xs text-slate-500">Current version {Math.max(...ranking.map((r) => r.version))}</span>
            <div className="flex gap-2">
              <ActionButton disabled={!rankingChanged} onClick={() => setRanking(config.ranking)}>
                Undo
              </ActionButton>
              <ActionButton
                tone="dark"
                disabled={!rankingChanged || !!rankingError}
                onClick={() => setSaving("ranking")}
              >
                Save ranking rules
              </ActionButton>
            </div>
          </div>
        </SectionCard>
      </div>

      {config.alerts && (
        <SectionCard title="Alert thresholds" className="mt-6">
          <p className="text-sm text-slate-600 mb-4">
            When an issue becomes an overdue alert in the notification centre. The first-response window is set by each
            company (Leads settings); approval reviews, availability and follow-ups use the values below.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ALERT_FIELDS.map((f) => (
              <label key={f.key} className="p-4 border border-gray-100 block">
                <span className="block font-medium text-luxury-black text-sm">{f.label}</span>
                <span className="block text-xs text-slate-500 mb-3">{f.hint}</span>
                <span className="flex items-center gap-2">
                  <input
                    type="number"
                    min={f.min}
                    max={f.max}
                    step={1}
                    value={alerts[f.key]}
                    onChange={(e) =>
                      setAlerts((a) => ({ ...a, [f.key]: e.target.value === "" ? "" : Number(e.target.value) }))
                    }
                    className="w-24 h-10 px-2 border border-gray-200 text-sm text-right"
                    aria-label={f.label}
                  />
                  <span className="text-sm text-slate-500">{f.unit}</span>
                </span>
              </label>
            ))}
          </div>
          {alertsError && <p className="text-xs text-red-500 mt-3">{alertsError}</p>}
          <div className="flex justify-end gap-2 mt-4">
            <ActionButton disabled={!alertsChanged} onClick={() => setAlerts(config.alerts)}>
              Undo
            </ActionButton>
            <ActionButton tone="dark" disabled={!alertsChanged || !!alertsError} onClick={() => setSaving("alerts")}>
              Save thresholds
            </ActionButton>
          </div>
        </SectionCard>
      )}

      {config.developers && (
        <SectionCard title="Property developers (Real Estate)" className="mt-6">
          <p className="text-sm text-slate-600 mb-4">
            The Developer list in the Real Estate listing form. Companies can still choose &ldquo;Other&rdquo; and type
            a name; that name stays on their listing only and is not added here.
          </p>
          <div className="flex flex-wrap gap-2 mb-4">
            {developers.length === 0 ? (
              <p className="text-sm text-slate-500">The list is empty. Add at least one developer.</p>
            ) : (
              developers.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1.5 border border-gray-300 bg-white pl-3 pr-1.5 py-1 text-xs text-luxury-black"
                >
                  {d}
                  <button
                    type="button"
                    onClick={() => setDevelopers((list) => list.filter((x) => x !== d))}
                    className="p-0.5 text-gray-500 hover:text-rose-600 cursor-pointer"
                    aria-label={`Remove ${d}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))
            )}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={developerDraft}
              maxLength={100}
              onChange={(e) => setDeveloperDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addDeveloper();
                }
              }}
              placeholder="Add a developer and press Enter"
              aria-label="Developer name"
              className="flex-1 h-10 px-3 border border-gray-300 text-sm focus:outline-none focus:border-luxury-gold placeholder:text-gray-400"
            />
            <ActionButton className="h-10" onClick={addDeveloper} disabled={!developerDraft.trim()}>
              Add
            </ActionButton>
          </div>
          <div className="flex justify-between items-center mt-4">
            <span className="text-xs text-slate-500">{developers.length} developers</span>
            <div className="flex gap-2">
              <ActionButton disabled={!developersChanged} onClick={() => setDevelopers(config.developers)}>
                Undo
              </ActionButton>
              <ActionButton
                tone="dark"
                disabled={!developersChanged || developers.length === 0}
                onClick={() => setSaving("developers")}
              >
                Save developer list
              </ActionButton>
            </div>
          </div>
        </SectionCard>
      )}

      <SectionCard
        title="Change history"
        className="mt-6"
        actions={
          <Link
            href="/admin/audit-log?entityType=configuration"
            className="text-[10px] uppercase tracking-widest text-gray-500 hover:text-luxury-gold"
          >
            Open in Audit Log →
          </Link>
        }
      >
        {config.history.length === 0 ? (
          <p className="text-sm text-slate-500">No rule changes yet.</p>
        ) : (
          <PagedList items={config.history}>
            {(shown) => (
              <div className="space-y-2">
                {shown.map((h) => {
                  const changes = configChanges(h.previousValue, h.newValue);
                  return (
                    <div key={`${h.at}-${h.action}`} className="p-3 bg-slate-50 text-sm">
                      <p className="font-medium text-luxury-black">{humanize(h.action.replace("config.", ""))}</p>
                      {changes.length > 0 && (
                        <ul className="text-xs text-slate-600 mt-1 space-y-0.5">
                          {changes.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      )}
                      {h.reason && <p className="text-slate-700 mt-1">“{h.reason}”</p>}
                      <p className="text-xs text-slate-500 mt-1">
                        {fmtGst(h.at)} · {h.actor}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </PagedList>
        )}
      </SectionCard>

      <ReasonModal
        open={!!saving}
        title={
          saving === "developers"
            ? "Save developer list"
            : saving === "alerts"
              ? "Save alert thresholds"
              : saving === "quality"
                ? "Save quality rules"
                : "Save ranking rules"
        }
        description={
          saving === "developers"
            ? "The Real Estate listing form shows the new list straight away. Existing listings keep their developer. The reason is kept in the audit log."
            : saving === "alerts"
              ? "New thresholds apply from the next alert check (within 5 minutes). The reason is kept in the audit log."
              : "A new rule version is created and every listing is recalculated. The reason is kept in the audit log."
        }
        confirmLabel={
          saving === "developers" ? "Save list" : saving === "alerts" ? "Save thresholds" : "Save and recalculate"
        }
        reasonLabel="Reason for the change"
        onConfirm={save}
        onClose={() => setSaving(null)}
      />
    </div>
  );
}

const ALERT_FIELDS: {
  key: keyof AlertThresholds;
  label: string;
  hint: string;
  unit: string;
  min: number;
  max: number;
}[] = [
  {
    key: "unassignedLeadMinutes",
    label: "Unassigned enquiry",
    hint: "Nobody assigned after",
    unit: "minutes",
    min: 1,
    max: 1440,
  },
  {
    key: "followUpGraceMinutes",
    label: "Missed follow-up",
    hint: "Still open this long after its time",
    unit: "minutes",
    min: 0,
    max: 1440,
  },
  {
    key: "reviewOverdueHours",
    label: "Approval review",
    hint: "Company or listing waiting for a decision",
    unit: "hours",
    min: 1,
    max: 720,
  },
];

/** Old → new lines for a configuration change (only what actually changed). */
const configChanges = (previous: unknown, next: unknown) =>
  auditChanges(previous, next)
    .filter((c) => c.from !== c.to)
    .map((c) => `${c.label}: ${c.from} → ${c.to}`);

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("w-11 h-6 rounded-full relative transition-colors", checked ? "bg-gold" : "bg-slate-300")}
    >
      <span
        className={cn(
          "absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all",
          checked ? "left-[22px]" : "left-0.5",
        )}
      />
    </button>
  );
}
