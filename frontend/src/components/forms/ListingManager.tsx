"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CompanyService } from "@/services/company.service";
import type { ListingFormDicts } from "./listing/dictionaries";
import {
  FORMS_BY_CATEGORY,
  type ListingFormId,
  type ListingFormOption,
  ListingFormSwitch,
} from "./listing/listingForms";

export default function ListingManager({ dicts }: { dicts: ListingFormDicts }) {
  const router = useRouter();
  const [form, setForm] = useState<ListingFormId | null>(null);
  const [categories, setCategories] = useState<ListingFormOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const response = await CompanyService.getMyCompany();
      if (cancelled) return;
      if (!response.success || !response.data) {
        setError(response.error || "Failed to load your company's categories.");
      } else {
        const forms = (response.data.category && FORMS_BY_CATEGORY[response.data.category]) || [];
        setCategories(forms);
        // Open the company's own form straight away.
        setForm(forms[0]?.id ?? null);
        if (forms.length === 0) setError("Listings for your company's category cannot be created here yet.");
      }
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="max-w-6xl mx-auto animate-slide-up pb-16">
      <div className="mb-12 flex items-center justify-between border-b border-gray-100 pb-8">
        <div>
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="text-[10px] uppercase tracking-widest text-gray-400 hover:text-luxury-black flex items-center mb-4 transition-colors"
          >
            <ArrowLeft size={12} className="mr-2" /> Back to Overview
          </button>
          <h2 className="text-3xl font-serif text-luxury-black">Listing</h2>
        </div>
        <div className="hidden md:block">
          <span className="text-[9px] uppercase tracking-widest text-gray-400 border border-gray-200 px-4 py-2 bg-white">
            Create Listing
          </span>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-24">
          <div className="w-8 h-8 border-4 border-luxury-gold border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && error && (
        <p className="mb-8 text-sm text-red-600 bg-red-50 border border-red-100 px-4 py-3">{error}</p>
      )}

      {!loading && form && (
        <ListingFormSwitch
          form={form}
          dicts={dicts}
          categoryId={form}
          onCategoryChange={(id) => setForm(id as ListingFormId)}
          categories={categories}
        />
      )}
    </div>
  );
}
