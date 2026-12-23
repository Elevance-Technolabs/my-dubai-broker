"use client";

import { AlertTriangle } from "lucide-react";
import type React from "react";
import { ActionButton } from "@/components/admin/ActionButton";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { cn } from "@/lib/utils/cn";
import { fmtAge, fmtDate, fmtMoney, fmtNumber, fmtPercent } from "@/lib/utils/format";
import type { AdminListingRow } from "@/types/api/admin";

/** The admin listing screens as a table. */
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
    <div className="bg-white border border-gray-100 overflow-x-auto">
      <table className="w-full text-left text-sm min-w-[2400px]">
        <thead>
          <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest text-slate-500">
            {[
              "Listing",
              "Location",
              "Category / offering / type",
              "Price",
              "Company",
              "Owner",
              "Assigned user",
              "Approval",
              "Publication",
              ...(showWaiting ? ["Waiting"] : []),
              "Reviewer",
              "Action required",
              "Views",
              "Enquiries",
              "Conversion",
              "Quality",
              "Visibility",
              "Last calculated",
              "Availability",
              "Expiry",
              "Created",
              "Updated",
              "Actions",
            ].map((h) => (
              <th key={h} className="px-4 py-4 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={() => onOpen(row)}
              className={cn("hover:bg-slate-50/50 cursor-pointer", row.overdue && "bg-rose-50/30")}
            >
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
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
                  <div className="min-w-0">
                    <p className="font-medium text-luxury-black truncate max-w-[220px]">{row.title}</p>
                    <p className="text-xs text-slate-500">
                      {row.publicRef}
                      {row.internalRef ? ` · ${row.internalRef}` : ""}
                    </p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-slate-700 max-w-[180px] truncate">{row.location ?? "—"}</td>
              <td className="px-4 py-3">
                <p className="text-slate-800">{row.categoryLabel}</p>
                <p className="text-xs text-slate-500">
                  {row.offeringLabel} · {row.assetTypeLabel}
                </p>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{fmtMoney(row.price, row.currency, row.priceOnRequest)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{row.company?.name ?? "—"}</td>
              <td className="px-4 py-3 whitespace-nowrap">{row.owner ?? "—"}</td>
              <td className="px-4 py-3 whitespace-nowrap">{row.assignedUser?.name ?? "—"}</td>
              <td className="px-4 py-3">
                <div className="flex flex-col items-start gap-1">
                  <StatusPill status={row.approvalStatus} label={row.approvalLabel} />
                  {row.pendingChanges && <Pill tone="gold">Changes pending</Pill>}
                  {row.permitPending && <Pill tone="gold">Permit renewal</Pill>}
                  {(row.flags ?? []).map((f) => (
                    <Pill key={f} tone="red">
                      {f}
                    </Pill>
                  ))}
                </div>
              </td>
              <td className="px-4 py-3">
                <StatusPill status={row.publicationStatus} label={row.publicationLabel} />
              </td>
              {showWaiting && (
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={cn(
                      "flex items-center gap-1.5",
                      row.overdue ? "text-rose-600 font-bold" : "text-slate-700",
                    )}
                  >
                    {row.overdue && <AlertTriangle size={14} />}
                    {fmtAge(row.ageHours)}
                  </span>
                </td>
              )}
              <td className="px-4 py-3">{renderReviewer(row)}</td>
              <td className="px-4 py-3 text-xs text-amber-700 max-w-[200px]">
                {row.actionRequired ?? <span className="text-slate-400">—</span>}
              </td>
              <td className="px-4 py-3">{fmtNumber(row.views)}</td>
              <td className="px-4 py-3">{fmtNumber(row.enquiries)}</td>
              <td className="px-4 py-3">{fmtPercent(row.conversionRate)}</td>
              <td className="px-4 py-3">
                {row.qualityScore != null ? (
                  <span title={row.qualityRating ?? undefined}>{row.qualityScore}/100</span>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {row.visibilityLevel ?? "—"}
                {row.visibilityBand ? <span className="text-xs text-slate-500 block">{row.visibilityBand}</span> : null}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{fmtDate(row.lastCalculatedAt)}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                {row.availability ? (
                  <>
                    {row.availability.isAvailable ? "Available" : "Not available"}
                    <span className="text-xs text-slate-500 block">Due {fmtDate(row.availability.nextConfirmDue)}</span>
                  </>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{fmtDate(row.expiresAt)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{fmtDate(row.createdAt)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{fmtDate(row.updatedAt)}</td>
              {/* biome-ignore lint/a11y/useKeyWithClickEvents: only keeps clicks from opening the row */}
              <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                <div className="flex gap-1.5">
                  {renderDecisions(row)}
                  {onPause && row.publicationStatus === "LIVE" && (
                    <ActionButton onClick={() => onPause(row)}>Pause</ActionButton>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
