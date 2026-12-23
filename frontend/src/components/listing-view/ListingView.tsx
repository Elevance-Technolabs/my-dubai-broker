"use client";

import { useState } from "react";
import { TrackImpressions } from "@/components/tracking/TrackListing";
import type { Listing } from "@/types/listing";
import SectionWrapper from "../layout/SectionWrapper";
import FilterModal from "./FilterModal";
import ListingFilterBar from "./ListingFilterBar";
import ListingGridView from "./ListingGridView";
import ListingViewHeader from "./ListingViewHeader";
import MainListingCard from "./MainListingCard";

interface ListingViewProps {
  title: string;
  listings: Listing[];
}

const ListingView = ({ title, listings }: ListingViewProps) => {
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [featured, ...rest] = listings;

  return (
    <>
      <SectionWrapper>
        <ListingViewHeader title={title} />
        <ListingFilterBar onOpenFilters={() => setIsFilterModalOpen(true)} />
      </SectionWrapper>
      <SectionWrapper bg="bg-bg-light">
        <TrackImpressions listingIds={listings.map((l) => l.id)} />
        <MainListingCard listing={featured} />
        <ListingGridView listings={rest.length ? rest : listings} />
      </SectionWrapper>

      <FilterModal isOpen={isFilterModalOpen} onClose={() => setIsFilterModalOpen(false)} />
    </>
  );
};

export default ListingView;
