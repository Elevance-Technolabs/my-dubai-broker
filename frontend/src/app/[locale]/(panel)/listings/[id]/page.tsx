"use client";

import { ArrowLeft } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ListingPermitPanel } from "@/components/forms/listing/ListingPermit";
import { ListingActions } from "@/components/listing-detail/ListingActions";
import { ListingNotices } from "@/components/listing-detail/ListingNotices";
import { ListingOverview } from "@/components/listing-detail/ListingOverview";
import ListingInsightsTabs from "@/components/listing-insights/ListingInsightsTabs";
import Button from "@/components/ui/Button";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { listingService } from "@/services/listing.service";
import { LISTING_CREATE_ROLES } from "@/types/enums";
import type { ListingRecord } from "@/types/listingRecord";

export default function ListingDetailsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { role } = useCurrentUser();
  const [listing, setListing] = useState<ListingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    listingService.getListingById(id).then((response) => {
      if (cancelled) return;
      if (response.success && response.data) setListing(response.data);
      else setError(response.error || "Failed to load this listing.");
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-4 border-luxury-gold border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-gray-400">{error || "Listing not found"}</p>
        <Button variant="dark" onClick={() => router.back()}>
          Go Back
        </Button>
      </div>
    );
  }

  // Roles that can edit listings can also confirm their availability.
  const canEdit = !!role && LISTING_CREATE_ROLES.includes(role) && listing.publicationStatus !== "DELETED";

  return (
    <div className="animate-slide-up pb-12">
      <div className="mb-8 flex justify-between items-center">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex items-center text-[10px] uppercase tracking-widest text-gray-400 hover:text-luxury-black transition-colors group"
        >
          <ArrowLeft size={14} className="mr-2 group-hover:-translate-x-1 transition-transform" />
          Return to Overview
        </button>
        <ListingActions listing={listing} onChange={(changes) => setListing({ ...listing, ...changes })} />
      </div>

      <ListingNotices listing={listing} />

      {listing.category === "REAL_ESTATE" && (
        <div className="mb-8">
          <ListingPermitPanel listingId={listing.id} viewer="company" canUpload={canEdit} />
        </div>
      )}

      <ListingInsightsTabs
        listingId={listing.id}
        viewer="company"
        canConfirmAvailability={canEdit && listing.approvalStatus === "APPROVED"}
        overview={<ListingOverview listing={listing} />}
      />
    </div>
  );
}
