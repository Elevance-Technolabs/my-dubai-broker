"use client";

import { DateField, FilterBar, FilterSelect, NumberField, SearchField } from "@/components/admin/Filters";
import {
  APPROVAL_OPTIONS,
  ASSET_TYPE_OPTIONS,
  CATEGORY_OPTIONS,
  OFFERING_OPTIONS,
  PUBLICATION_OPTIONS,
} from "@/data/filterOptions";
import { AWAITING_DECISION } from "@/data/listingDecisions";

type Option = { value: string; label: string };

const SORT_OPTIONS: Option[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "waiting", label: "Waiting longest" },
  { value: "price_high", label: "Price: high to low" },
  { value: "price_low", label: "Price: low to high" },
  { value: "quality", label: "Quality score" },
  { value: "visibility", label: "Visibility" },
  { value: "views", label: "Views" },
  { value: "enquiries", label: "Enquiries" },
  { value: "expiry", label: "Expiry date" },
];

export const emptyListingFilters = {
  search: "",
  category: "",
  offeringType: "",
  assetType: "",
  companyId: "",
  creatorId: "",
  reviewerId: "",
  approvalStatus: "",
  publicationStatus: "",
  scoreMin: "",
  scoreMax: "",
  dateFrom: "",
  dateTo: "",
  sort: "",
  flagged: "",
};
export type ListingFilterValues = typeof emptyListingFilters;

/** The filter bar of the admin listing screens. */
export function ListingFilters({
  mode,
  filters,
  setFilter,
  onReset,
  companies,
  users,
  reviewers,
}: {
  mode: "all" | "queue";
  filters: ListingFilterValues;
  setFilter: (key: keyof ListingFilterValues, value: string) => void;
  onReset: () => void;
  companies: Option[];
  users: Option[];
  /** Left out for reviewers, who only see their own listings. */
  reviewers?: Option[];
}) {
  return (
    <FilterBar onReset={onReset}>
      <SearchField
        value={filters.search}
        onChange={(v) => setFilter("search", v)}
        placeholder="Title, reference, company, agent, location, permit"
      />
      <FilterSelect
        label="Category"
        value={filters.category}
        onChange={(v) => setFilter("category", v)}
        options={CATEGORY_OPTIONS}
      />
      <FilterSelect
        label="Offering"
        value={filters.offeringType}
        onChange={(v) => setFilter("offeringType", v)}
        options={OFFERING_OPTIONS}
      />
      <FilterSelect
        label="Asset type"
        value={filters.assetType}
        onChange={(v) => setFilter("assetType", v)}
        options={ASSET_TYPE_OPTIONS}
      />
      <FilterSelect
        label="Company"
        value={filters.companyId}
        onChange={(v) => setFilter("companyId", v)}
        options={companies}
      />
      <FilterSelect
        label="User"
        value={filters.creatorId}
        onChange={(v) => setFilter("creatorId", v)}
        options={users}
      />
      {reviewers && (
        <FilterSelect
          label="Reviewer"
          value={filters.reviewerId}
          onChange={(v) => setFilter("reviewerId", v)}
          options={[{ value: "unassigned", label: "Unassigned" }, ...reviewers]}
        />
      )}
      <FilterSelect
        label="Approval"
        value={filters.approvalStatus}
        onChange={(v) => setFilter("approvalStatus", v)}
        options={
          mode === "queue" ? APPROVAL_OPTIONS.filter((o) => AWAITING_DECISION.includes(o.value)) : APPROVAL_OPTIONS
        }
      />
      {mode === "all" && (
        <FilterSelect
          label="Publication"
          value={filters.publicationStatus}
          onChange={(v) => setFilter("publicationStatus", v)}
          options={PUBLICATION_OPTIONS}
        />
      )}
      <FilterSelect
        label="Trust flags"
        value={filters.flagged}
        onChange={(v) => setFilter("flagged", v)}
        options={[{ value: "true", label: "Flagged only" }]}
      />
      <NumberField
        label="Score min"
        value={filters.scoreMin}
        min={0}
        max={100}
        onChange={(v) => setFilter("scoreMin", v)}
      />
      <NumberField
        label="Score max"
        value={filters.scoreMax}
        min={0}
        max={100}
        onChange={(v) => setFilter("scoreMax", v)}
      />
      <DateField label="Created from" value={filters.dateFrom} onChange={(v) => setFilter("dateFrom", v)} />
      <DateField label="Created to" value={filters.dateTo} onChange={(v) => setFilter("dateTo", v)} />
      <FilterSelect
        label="Sort"
        value={filters.sort}
        allLabel={mode === "queue" ? "Waiting longest" : "Newest"}
        onChange={(v) => setFilter("sort", v)}
        options={SORT_OPTIONS}
      />
    </FilterBar>
  );
}
