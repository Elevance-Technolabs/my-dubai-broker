"use client";

import { LayoutGrid, Rows3 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState, StatTile } from "@/components/admin/Cards";
import { ExportButton } from "@/components/admin/ExportButton";
import { ListingCards } from "@/components/admin/ListingCards";
import { ListingDrawer } from "@/components/admin/ListingDrawer";
import { emptyListingFilters, ListingFilters } from "@/components/admin/ListingFilters";
import { ListingTable } from "@/components/admin/ListingTable";
import { Pagination } from "@/components/admin/Navigation";
import { overviewBack, PageHeader } from "@/components/admin/PageHeader";
import { ReasonModal } from "@/components/admin/ReasonModal";
import { ReviewerSelect } from "@/components/admin/ReviewerSelect";
import { Spinner } from "@/components/admin/Spinner";
import { canDecide, LISTING_DECISIONS, type ListingDecision } from "@/data/listingDecisions";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { cn } from "@/lib/utils/cn";
import { today } from "@/lib/utils/dates";
import { downloadCsv } from "@/lib/utils/downloadCsv";
import { filtersFromUrl } from "@/lib/utils/filtersFromUrl";
import { AdminService } from "@/services/admin.service";
import type { AdminListingRow, AdminListings } from "@/types/api/admin";
import { UserRole } from "@/types/enums";

type Option = { value: string; label: string };

type Mode = "all" | "queue";

const VIEW_KEY = "mdb_admin_listing_view";

export default function AdminListingsView({ mode = "all" }: { mode?: Mode }) {
  const isSuperAdmin = useCurrentUser().role === UserRole.SUPER_ADMIN;
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminListings | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"table" | "cards">("table");
  const [reviewers, setReviewers] = useState<Option[]>([]);
  const [companies, setCompanies] = useState<Option[]>([]);
  const [users, setUsers] = useState<Option[]>([]);
  const [selected, setSelected] = useState<AdminListingRow | null>(null);
  const [decision, setDecision] = useState<{ row: AdminListingRow; status: ListingDecision } | null>(null);
  const searchParams = useSearchParams();
  // Opened from an Overview card: start with its filter (e.g. ?publicationStatus=LIVE).
  const [filters, setFilters] = useState(() => filtersFromUrl(searchParams, emptyListingFilters));
  const linkedListingId = searchParams.get("listing");

  // Opened from a notification: show that listing's details straight away.
  useEffect(() => {
    if (!linkedListingId) return;
    AdminService.getListingTable({ listing: linkedListingId, limit: 1 }).then((res) => {
      const row = res.success ? res.data?.listings?.[0] : null;
      if (row) setSelected(row);
      else toast.error("That listing could not be found.");
    });
  }, [linkedListingId]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      if (saved === "cards" || saved === "table") setView(saved);
    } catch {
      // ignore
    }
    AdminService.getReviewers().then(
      (r) => r.success && r.data && setReviewers(r.data.map((u) => ({ value: u.id, label: u.name }))),
    );
    AdminService.getCompanies({ limit: 100, sort: "name" }).then(
      (r) => r.success && setCompanies((r.data?.companies ?? []).map((c) => ({ value: c.id, label: c.name }))),
    );
    AdminService.getAllUsers({ type: "partner", limit: 100 }).then(
      (r) =>
        r.success &&
        setUsers((r.data?.users ?? []).map((u) => ({ value: u.id, label: `${u.name} (${u.company?.name ?? "—"})` }))),
    );
  }, []);

  const changeView = (v: "table" | "cards") => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      // ignore
    }
  };

  const setFilter = (key: keyof typeof emptyListingFilters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const query = useMemo(() => ({ ...filters, queue: mode === "queue" ? "true" : undefined }), [filters, mode]);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await AdminService.getListingTable({ ...query, page, limit: 25 });
    if (res.success && res.data) setData(res.data);
    else toast.error(res.error || "Failed to load listings");
    setLoading(false);
  }, [query, page]);

  useEffect(() => {
    load();
  }, [load]);

  const assignReviewer = async (listingId: string, reviewerId: string | null) => {
    const res = await AdminService.setListingReviewer(listingId, reviewerId);
    if (!res.success) {
      toast.error(res.error || "Failed to assign reviewer");
      return false;
    }
    toast.success(reviewerId ? "Reviewer assigned" : "Reviewer removed");
    // Update the row in place instead of reloading the whole table.
    const reviewer = reviewers.find((r) => r.value === reviewerId);
    setData((d) =>
      d
        ? {
            ...d,
            listings: d.listings.map((l) =>
              l.id === listingId
                ? {
                    ...l,
                    reviewerAssigned: !!reviewerId,
                    reviewer: reviewer ? { id: reviewer.value, name: reviewer.label } : null,
                  }
                : l,
            ),
          }
        : d,
    );
    return true;
  };

  const [changesDecision, setChangesDecision] = useState<{ row: AdminListingRow; kind: "approve" | "reject" } | null>(
    null,
  );

  const confirmChangesDecision = async (reason: string) => {
    const d = changesDecision;
    if (!d) return false;
    const res =
      d.kind === "approve"
        ? await AdminService.approveListingChanges(d.row.id, reason)
        : await AdminService.rejectListingChanges(d.row.id, reason);
    if (!res.success) {
      toast.error(res.error || "Failed to update the changes");
      return false;
    }
    toast.success(
      d.kind === "approve" ? "Changes approved and live" : "Changes rejected. The partner has been told why.",
    );
    setSelected(null);
    load();
    return true;
  };

  const confirmDecision = async (reason: string, internalNote: string) => {
    if (!decision) return false;
    const res = await AdminService.updateListingStatus(
      decision.row.id,
      decision.status,
      reason || undefined,
      internalNote,
    );
    if (!res.success) {
      toast.error(res.error || "Failed to update listing");
      return false;
    }
    toast.success(LISTING_DECISIONS[decision.status].success);
    setSelected(null);
    load();
    return true;
  };

  const pause = async (row: AdminListingRow) => {
    const res = await AdminService.pauseListing(row.id);
    if (res.success) {
      toast.success("Listing paused");
      load();
    } else toast.error(res.error || "Failed to pause listing");
  };

  const rows = data?.listings ?? [];

  const decisionButtons = (row: AdminListingRow) =>
    canDecide(row) && (
      <>
        <ActionButton
          tone="gold"
          onClick={(e) => {
            e.stopPropagation();
            setDecision({ row, status: "APPROVED" });
          }}
        >
          Approve
        </ActionButton>
        <ActionButton
          onClick={(e) => {
            e.stopPropagation();
            setDecision({ row, status: "CHANGES_REQUIRED" });
          }}
        >
          Changes
        </ActionButton>
        <ActionButton
          tone="danger"
          onClick={(e) => {
            e.stopPropagation();
            setDecision({ row, status: "REJECTED" });
          }}
        >
          Reject
        </ActionButton>
      </>
    );

  const reviewerList = reviewers.map((r) => ({ id: r.value, name: r.label }));
  // Only super admins assign reviewers; a reviewer sees the name.
  const reviewerSelect = (row: AdminListingRow, className = "w-44") =>
    !isSuperAdmin ? (
      <span className="text-sm text-luxury-black whitespace-nowrap">
        {row.reviewerAssigned ? row.reviewer?.name : "Unassigned"}
      </span>
    ) : (
      // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: only keeps clicks from opening the row
      <div onClick={(e) => e.stopPropagation()}>
        <ReviewerSelect
          value={row.reviewerAssigned ? row.reviewer?.id : ""}
          reviewers={reviewerList}
          onSave={(id) => assignReviewer(row.id, id)}
          className={className}
          ariaLabel={`Reviewer for ${row.title}`}
        />
      </div>
    );
  // The drawer reads the live row, so a reviewer change shows there too.
  const selectedRow = selected ? (rows.find((r) => r.id === selected.id) ?? selected) : null;

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        back={overviewBack(searchParams)}
        title={mode === "queue" ? "Listing Approvals" : "All Listings"}
        subtitle={
          !isSuperAdmin
            ? mode === "queue"
              ? "Listings assigned to you that are waiting for a decision, oldest first."
              : "Every listing assigned to you."
            : mode === "queue"
              ? "Submissions waiting for a decision, oldest first."
              : "Every listing across every company and category."
        }
        actions={
          <>
            <div className="flex border border-gray-200 h-10">
              <button
                type="button"
                onClick={() => changeView("table")}
                className={cn(
                  "w-10 flex items-center justify-center transition-colors cursor-pointer",
                  view === "table" ? "bg-luxury-black text-white" : "bg-white text-gray-400 hover:text-luxury-black",
                )}
                aria-label="Table view"
              >
                <Rows3 size={16} />
              </button>
              <button
                type="button"
                onClick={() => changeView("cards")}
                className={cn(
                  "w-10 flex items-center justify-center transition-colors cursor-pointer",
                  view === "cards" ? "bg-luxury-black text-white" : "bg-white text-gray-400 hover:text-luxury-black",
                )}
                aria-label="Card view"
              >
                <LayoutGrid size={16} />
              </button>
            </div>
            <ExportButton onClick={() => downloadCsv("/listings/admin/export", query, `listings-${today()}.csv`)} />
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatTile label={mode === "queue" ? "Waiting for review" : "Listings"} value={data?.pagination?.total ?? "—"} />
        <StatTile
          label="Overdue reviews"
          value={data?.summary?.overdue ?? "—"}
          tone={(data?.summary?.overdue ?? 0) > 0 ? "red" : "slate"}
          hint="Waiting more than 48 hours"
        />
        {isSuperAdmin ? (
          <StatTile label="No reviewer assigned" value={data?.summary?.unassigned ?? "—"} />
        ) : (
          <StatTile label="Assigned to you" value={data?.pagination?.total ?? "—"} />
        )}
        <StatTile
          label="Trust flags"
          value={data?.summary?.flagged ?? "—"}
          tone={(data?.summary?.flagged ?? 0) > 0 ? "amber" : "slate"}
          hint="Duplicates, availability, expiry, media, claims"
          onClick={() => setFilter("flagged", filters.flagged ? "" : "true")}
          active={!!filters.flagged}
        />
      </div>

      <ListingFilters
        mode={mode}
        filters={filters}
        setFilter={setFilter}
        onReset={() => {
          setFilters(emptyListingFilters);
          setPage(1);
        }}
        companies={companies}
        users={users}
        reviewers={isSuperAdmin ? reviewers : undefined}
      />

      {loading && !data ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState
          message={mode === "queue" ? "Nothing is waiting for review." : "No listings match these filters."}
        />
      ) : view === "cards" ? (
        <ListingCards
          rows={rows}
          onOpen={setSelected}
          renderDecisions={decisionButtons}
          renderReviewer={reviewerSelect}
        />
      ) : (
        <ListingTable
          rows={rows}
          showWaiting={mode === "queue"}
          onOpen={setSelected}
          onPause={isSuperAdmin ? pause : undefined}
          renderDecisions={decisionButtons}
          renderReviewer={reviewerSelect}
        />
      )}
      <Pagination
        page={page}
        totalPages={data?.pagination?.totalPages ?? 1}
        total={data?.pagination?.total}
        onChange={setPage}
      />

      {selectedRow && (
        <ListingDrawer
          row={selectedRow}
          onClose={() => setSelected(null)}
          onDecision={(status) => setDecision({ row: selectedRow, status })}
          onChangesDecision={(kind) => setChangesDecision({ row: selectedRow, kind })}
          onPermitChanged={load}
          reviewerSelect={reviewerSelect(selectedRow, "w-56")}
        />
      )}

      <ReasonModal
        open={!!decision}
        title={decision ? LISTING_DECISIONS[decision.status].title : ""}
        description={
          decision && (
            <>
              <span className="font-medium text-luxury-black">{decision.row.title}</span> — {decision.row.company?.name}
            </>
          )
        }
        confirmLabel={decision ? LISTING_DECISIONS[decision.status].confirm : ""}
        reasonLabel={decision ? LISTING_DECISIONS[decision.status].reasonLabel : ""}
        reasonRequired={decision ? LISTING_DECISIONS[decision.status].reasonRequired : true}
        tone={decision ? LISTING_DECISIONS[decision.status].tone : "dark"}
        withInternalNote
        onConfirm={confirmDecision}
        onClose={() => setDecision(null)}
      />

      <ReasonModal
        open={!!changesDecision}
        title={changesDecision?.kind === "approve" ? "Approve changes" : "Reject changes"}
        description={
          changesDecision && (
            <>
              <span className="font-medium text-luxury-black">{changesDecision.row.title}</span> —{" "}
              {changesDecision.kind === "approve"
                ? "the changes replace the current version."
                : "the changes are discarded and the current version stays. The partner sees your reason."}
            </>
          )
        }
        confirmLabel={changesDecision?.kind === "approve" ? "Approve changes" : "Reject changes"}
        reasonLabel={changesDecision?.kind === "approve" ? "Message to the partner" : "Reason shown to the partner"}
        reasonRequired={changesDecision?.kind === "reject"}
        tone={changesDecision?.kind === "approve" ? "gold" : "danger"}
        onConfirm={confirmChangesDecision}
        onClose={() => setChangesDecision(null)}
      />
    </div>
  );
}
