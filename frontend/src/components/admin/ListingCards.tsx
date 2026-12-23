"use client";

import { ImageOff } from "lucide-react";
import type React from "react";
import { Pill, StatusPill } from "@/components/admin/Pill";
import { cn } from "@/lib/utils/cn";
import { fmtMoney } from "@/lib/utils/format";
import type { AdminListingRow } from "@/types/api/admin";

/** The admin listing screens as picture cards. */
export function ListingCards({
  rows,
  onOpen,
  renderDecisions,
  renderReviewer,
}: {
  rows: AdminListingRow[];
  onOpen: (row: AdminListingRow) => void;
  renderDecisions: (row: AdminListingRow) => React.ReactNode;
  renderReviewer: (row: AdminListingRow, className?: string) => React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {rows.map((row) => (
        // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the title inside is the button for the keyboard
        <div
          key={row.id}
          onClick={() => onOpen(row)}
          className={cn(
            "bg-white border overflow-hidden cursor-pointer hover:border-luxury-gold/60 transition-colors",
            row.overdue ? "border-rose-200" : "border-gray-100",
          )}
        >
          <div className="aspect-video bg-slate-100 relative">
            {row.thumbnail ? (
              <img loading="lazy" decoding="async" src={row.thumbnail} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-300">
                <ImageOff />
              </div>
            )}
            <div className="absolute top-3 left-3 flex gap-1.5">
              <StatusPill status={row.approvalStatus} />
              <StatusPill status={row.publicationStatus} />
            </div>
          </div>
          <div className="p-4 space-y-2">
            <button
              type="button"
              className="block w-full text-left font-medium text-luxury-black truncate cursor-pointer"
            >
              {row.title}
            </button>
            <p className="text-xs text-slate-500">
              {row.publicRef} · {row.company?.name}
            </p>
            <p className="text-sm text-slate-800">{fmtMoney(row.price, row.currency, row.priceOnRequest)}</p>
            <div className="flex flex-wrap gap-1.5 text-xs">
              <Pill>{row.categoryLabel}</Pill>
              <Pill>{row.offeringLabel}</Pill>
              {row.qualityScore != null && <Pill tone="gold">Quality {row.qualityScore}</Pill>}
              {row.visibilityLevel && <Pill tone="blue">{row.visibilityLevel}</Pill>}
              {row.pendingChanges && <Pill tone="gold">Changes pending</Pill>}
              {row.permitPending && <Pill tone="gold">Permit renewal</Pill>}
              {row.overdue && <Pill tone="red">Overdue</Pill>}
              {(row.flags ?? []).map((f) => (
                <Pill key={f} tone="red">
                  {f}
                </Pill>
              ))}
            </div>
            {row.actionRequired && <p className="text-xs text-amber-700">{row.actionRequired}</p>}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: only keeps clicks from opening the card */}
            <div className="flex flex-wrap gap-2 pt-3" onClick={(e) => e.stopPropagation()}>
              {renderDecisions(row)}
              {renderReviewer(row, "w-full")}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
