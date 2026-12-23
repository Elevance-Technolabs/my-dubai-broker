"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { type EditableListing, toEditableListing } from "@/lib/utils/editableListing";
import { listingService } from "@/services/listing.service";
import type { ListingFormDicts } from "./listing/dictionaries";
import { LISTING_FORMS, ListingFormSwitch } from "./listing/listingForms";

export default function EditListingManager({ dicts, listingId }: { dicts: ListingFormDicts; listingId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [listing, setListing] = useState<EditableListing | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);

      // With pending changes applied: a second edit continues from the first
      // rather than from the live version.
      const res = await listingService.getListingById(listingId, { withPending: true });
      if (cancelled) return;
      if (!res.success || !res.data) {
        setError(res.error || "Listing not found");
      } else {
        const editable = toEditableListing(res.data);
        setListing(editable);
        if (!editable) setError(`Editing ${res.data.categoryLabel ?? "this"} listings isn't supported yet`);
      }
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [listingId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-10 h-10 border-4 border-luxury-gold border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <p className="text-gray-400">{error || "Listing not found"}</p>
        <Button variant="dark" onClick={() => router.push("/dashboard")}>
          Back to Overview
        </Button>
      </div>
    );
  }

  return (
    <ListingFormSwitch
      form={listing.form}
      dicts={dicts}
      categoryId={listing.form}
      onCategoryChange={() => {}}
      categories={[LISTING_FORMS[listing.form]]}
      editing={{ listingId, listing }}
    />
  );
}
