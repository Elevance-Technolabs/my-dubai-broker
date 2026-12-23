"use client";
"use no memo";

import type { ReactNode } from "react";
import { type FieldValues, FormProvider } from "react-hook-form";
import Button from "@/components/ui/Button";
import ListingPhotosField from "./ListingPhotosField";
import type { ListingFormState } from "./useListingForm";

/** Layout of every listing form: its sections on the left; photos and the save button on the right. */
export default function ListingFormShell<TInput extends FieldValues, TOutput>({
  form: { methods, onSubmit, isSubmitting, isEdit },
  labels,
  children,
}: {
  form: ListingFormState<TInput, TOutput>;
  labels: { media: string; submit: string; submitting: string };
  children: ReactNode;
}) {
  const idleLabel = isEdit ? "Save Changes" : labels.submit;
  const busyLabel = isEdit ? "Saving..." : labels.submitting;

  return (
    <FormProvider {...methods}>
      <form onSubmit={onSubmit} className="bg-white shadow-[0_2px_20px_rgba(0,0,0,0.01)] border border-gray-50">
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-gray-100 items-start">
          <div className="lg:col-span-7 p-12 space-y-12">{children}</div>

          <div className="lg:col-span-5 p-12 bg-gray-50/50 flex flex-col border-l border-gray-100 lg:sticky lg:top-0 lg:h-[calc(100vh-2rem)] overflow-y-auto custom-scrollbar">
            <h3 className="text-[10px] uppercase tracking-widest text-gray-400 font-semibold mb-8">{labels.media}</h3>

            <div className="space-y-4 mb-auto">
              <ListingPhotosField />
            </div>

            <div className="mt-12 pt-8 border-t border-gray-200">
              <Button
                type="submit"
                variant="dark"
                className="w-full shadow-lg hover:shadow-xl h-12 text-[10px] tracking-widest uppercase font-bold"
                disabled={isSubmitting}
              >
                {isSubmitting ? busyLabel : idleLabel}
              </Button>
              <p className="text-center text-[9px] text-gray-300 uppercase tracking-widest mt-4">
                {isEdit ? "Changes to a live listing go live after review" : "Listing pending admin verification"}
              </p>
            </div>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
