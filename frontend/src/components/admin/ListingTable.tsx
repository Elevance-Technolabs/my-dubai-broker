"use client";

import { AlertTriangle } from "lucide-react";
import type React from "react";
import { ActionButton } from "@/components/admin/ActionButton";
import { DataTable } from "@/components/admin/DataTable";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { cn } from "@/lib/utils/cn";
import { fmtAge, fmtDate, fmtMoney, fmtNumber, fmtPercent } from "@/lib/utils/format";
import type { AdminListingRow } from "@/types/api/admin";

/** Several small values in one cell, each with its name. */
function Facts({ items }: { items: Record<string, React.ReactNode> }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs">
      {Object.entries(items).map(([name, value]) => (
        <div key={name} className="contents">
          <dt className="whitespace-nowrap text-slate-500">{name}</dt>
          <dd className="whitespace-nowrap text-slate-800">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The admin listing screens as a table; related values share a column so that a row fits on the screen. */
export function ListingTable({
  rows,
  showWaiting,
  onOpen,
  onPause,
  renderDecisions,
  renderReviewer,
}: {
  rows: AdminListingRow[];
  onOpen: (row: AdminListingRow) => void;
  renderDecisions: (row: AdminListingRow) => React.ReactNode;
  renderReviewer: (row: AdminListingRow, className?: string) => React.ReactNode;
  /** Adds the waiting time (approval queue). */
  showWaiting: boolean;
  /** Only super admins can pause a live listing. */
  onPause?: (row: AdminListingRow) => void;
}) {
  return (
    <DataTable columns={["Listing", "Company and reviewer", "Status", "Performance", "Dates", "Actions"]}>
      {rows.map((row) => (
        <tr
          key={row.id}
          onClick={() => onOpen(row)}
          className={cn("align-top hover:bg-slate-50/50 cursor-pointer", row.overdue && "bg-rose-50/30")}
        >
          <td>
            <div className="flex gap-3">
              <div className="w-14 h-10 bg-slate-100 overflow-hidden shrink-0">
                {row.thumbnail && (
                  <img
                    loading="lazy"
                    decoding="async"
                    src={row.thumbnail}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-28 space-y-0.5 text-xs text-slate-500">
                <p className="text-sm font-medium text-luxury-black line-clamp-2" title={row.title}>
                  {row.title}
                </p>
                <p>
                  <span className="whitespace-nowrap">{row.publicRef}</span>
                  {row.internalRef && (
                    <>
                      {" · "}
                      <span className="whitespace-nowrap">{row.internalRef}</span>
                    </>
                  )}
                </p>
                <p className="text-sm text-slate-800">{fmtMoney(row.price, row.currency, row.priceOnRequest)}</p>
                <p>{[row.categoryLabel, row.offeringLabel, row.assetTypeLabel].join(" · ")}</p>
                <p>{row.location ?? "—"}</p>
              </div>
            </div>
          </td>
          <td>
            <p className="mb-1 text-luxury-black">{row.company?.name ?? "—"}</p>
            <Facts items={{ Owner: row.owner, User: row.assignedUser?.name }} />
            <div className="mt-2">{renderReviewer(row, "w-36")}</div>
          </td>
          <td>
            <div className="flex flex-col items-start gap-1 @max-[1100px]:*:whitespace-normal">
              <StatusPill status={row.approvalStatus} label={row.approvalLabel} />
              <StatusPill status={row.publicationStatus} label={row.publicationLabel} />
              {row.pendingChanges && <Pill tone="gold">Changes pending</Pill>}
              {row.permitPending && <Pill tone="gold">Permit renewal</Pill>}
              {(row.flags ?? []).map((f) => (
                <Pill key={f} tone="red">
                  {f}
                </Pill>
              ))}
              {showWaiting && (
                <span
                  className={cn(
                    "flex items-center gap-1.5 text-xs",
                    row.overdue ? "text-rose-600 font-bold" : "text-slate-700",
                  )}
                >
                  {row.overdue && <AlertTriangle size={14} />}
                  Waiting {fmtAge(row.ageHours)}
                </span>
              )}
              {row.actionRequired && <span className="text-xs text-amber-700">{row.actionRequired}</span>}
            </div>
          </td>
          <td>
            <Facts
              items={{
                Views: fmtNumber(row.views),
                Enquiries: fmtNumber(row.enquiries),
                Conversion: fmtPercent(row.conversionRate),
                Quality:
                  row.qualityScore != null ? (
                    <span title={row.qualityRating ?? undefined}>{row.qualityScore}/100</span>
                  ) : null,
                Visibility: row.visibilityLevel && (
                  <>
                    {row.visibilityLevel}
                    {row.visibilityBand && <span className="block text-slate-500">{row.visibilityBand}</span>}
                  </>
                ),
              }}
            />
          </td>
          <td>
            <Facts
              items={{
                Created: fmtDate(row.createdAt),
                Updated: fmtDate(row.updatedAt),
                Calculated: fmtDate(row.lastCalculatedAt),
                Expires: fmtDate(row.expiresAt),
                Available: row.availability && (row.availability.isAvailable ? "Yes" : "No"),
                "Confirm by": fmtDate(row.availability?.nextConfirmDue),
              }}
            />
          </td>
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: only keeps clicks from opening the row */}
          <td onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-col gap-1.5">
              {renderDecisions(row)}
              {onPause && row.publicationStatus === "LIVE" && (
                <ActionButton onClick={() => onPause(row)}>Pause</ActionButton>
              )}
            </div>
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
