import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { ListingStateFilter } from "@/lib/listingState";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { usePagination } from "@/lib/usePagination";
import { type CompanyListings, listingService } from "@/services/listing.service";
import { COMPANY_MANAGEMENT_ROLES } from "@/types/enums";

/**
 * A page of the listings the user works with: owners and managers see the
 * whole company's, everyone else the ones they created.
 */
export function useCompanyListings({
  state,
  search,
  creatorId,
}: {
  state: ListingStateFilter;
  search?: string;
  creatorId?: string;
}) {
  const { role } = useCurrentUser();
  const paging = usePagination();
  const { page, pageSize } = paging;
  const [data, setData] = useState<CompanyListings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!role) return;
    let cancelled = false;
    setLoading(true);
    const load = COMPANY_MANAGEMENT_ROLES.includes(role) ? listingService.getListings : listingService.getMyListings;
    load({ state, search, creatorId, page, limit: pageSize }).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setData(res.data);
      else toast.error(res.error || "Failed to load listings");
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [role, state, search, creatorId, page, pageSize]);

  return { data, loading, paging };
}
