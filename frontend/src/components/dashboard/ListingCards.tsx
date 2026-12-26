import { EmptyState } from "@/components/admin/Cards";
import { Pagination } from "@/components/admin/Pagination";
import { Spinner } from "@/components/admin/Spinner";
import AssetCard from "@/components/dashboard/AssetCard";
import { LISTING_STATE_LABELS, listingStateOf } from "@/lib/listingState";
import type { useCompanyListings } from "@/lib/useCompanyListings";
import { cn } from "@/lib/utils/cn";
import { fmtDate } from "@/lib/utils/format";
import { fmtListingPrice } from "@/lib/utils/listingPrice";

const PLACEHOLDER = "https://images.unsplash.com/photo-1613490493576-7fde63acd811?q=80&w=1920&auto=format&fit=crop";

/** A page of the company's listings as cards. */
export function ListingCards({
  data,
  loading,
  paging,
  emptyMessage,
}: ReturnType<typeof useCompanyListings> & { emptyMessage: string }) {
  if (loading && !data) return <Spinner />;
  if (!data?.listings.length) return <EmptyState message={emptyMessage} />;

  return (
    <>
      <div className={cn("grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8", loading && "opacity-60")}>
        {data.listings.map((listing) => {
          const state = listingStateOf(listing);
          const isDeleted = state === "DELETED";
          return (
            <AssetCard
              key={listing.id}
              id={listing.id}
              categoryLabel={listing.categoryLabel}
              title={listing.title}
              price={fmtListingPrice(listing.pricing)}
              image={listing.media?.photos?.[0] || PLACEHOLDER}
              approvalStatus={state}
              statusLabel={LISTING_STATE_LABELS[state]}
              secondaryLabel={listing.pendingChanges && !isDeleted ? "Changes pending" : null}
              date={fmtDate(isDeleted ? listing.deleted?.at : listing.timestamps?.createdAt)}
              rejectionReason={listing.adminRejectionReason}
            />
          );
        })}
      </div>
      <Pagination paging={paging} total={data.pagination.total} />
    </>
  );
}
