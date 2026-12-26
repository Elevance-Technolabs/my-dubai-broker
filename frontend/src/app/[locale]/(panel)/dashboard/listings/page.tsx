"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SearchField } from "@/components/admin/Filters";
import { Tabs } from "@/components/admin/Navigation";
import { PageHeader } from "@/components/admin/PageHeader";
import { ListingCards } from "@/components/dashboard/ListingCards";
import Button from "@/components/ui/Button";
import { LISTING_STATE_LABELS, type ListingStateFilter } from "@/lib/listingState";
import { useCompanyListings } from "@/lib/useCompanyListings";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { COMPANY_MANAGEMENT_ROLES, LISTING_CREATE_ROLES } from "@/types/enums";

const TAB_LABELS: Record<ListingStateFilter, string> = { ACTIVE: "All", ...LISTING_STATE_LABELS };
const TABS = Object.keys(TAB_LABELS) as ListingStateFilter[];

/**
 * Every listing the user can work on (drafts, under review, live,
 * unpublished, sold out, rejected and deleted), with a Create button.
 */
export default function ListingsPage() {
  const { role: userRole } = useCurrentUser();
  const canManageCompany = !!userRole && COMPANY_MANAGEMENT_ROLES.includes(userRole);
  const canCreate = !!userRole && LISTING_CREATE_ROLES.includes(userRole);

  const [tab, setTab] = useState<ListingStateFilter>("ACTIVE");
  const [search, setSearch] = useState("");
  const listings = useCompanyListings({ state: tab, search });
  const counts = listings.data?.counts;
  const { setPage } = listings.paging;

  const emptyMessage = () => {
    if (search) return "No listings match.";
    if (tab !== "ACTIVE") return "No listings here.";
    return canCreate ? "No listings yet. Create your first listing." : "No listings yet.";
  };

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title={canManageCompany ? "Listings" : "My Listings"}
        subtitle="Every listing, from draft to live. Deleted listings stay under their own tab as history."
        actions={
          canCreate && (
            <Link href="/listings">
              <Button variant="dark" className="h-10 px-6 text-[10px] tracking-widest">
                <Plus className="w-3 h-3 mr-2" /> Create Listing
              </Button>
            </Link>
          )
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-6">
        <Tabs<ListingStateFilter>
          active={tab}
          onChange={(next) => {
            setTab(next);
            setPage(1);
          }}
          tabs={TABS.filter((t) => t === "ACTIVE" || t === tab || !!counts?.[t]).map((t) => ({
            key: t,
            label: TAB_LABELS[t],
            count: counts?.[t] ?? 0,
          }))}
        />
        <SearchField
          value={search}
          onChange={(text) => {
            setSearch(text);
            setPage(1);
          }}
          placeholder="Title, reference, city or area"
          className="w-full lg:w-72 shrink-0"
        />
      </div>

      <ListingCards {...listings} emptyMessage={emptyMessage()} />
    </div>
  );
}
