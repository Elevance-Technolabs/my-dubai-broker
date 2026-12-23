"use client";

import { X } from "lucide-react";
import { type ComponentProps, useState } from "react";
import PopupPortal from "@/components/ui/PopupPortal";
import { clearFields } from "@/lib/listingFilters";
import FilterFields from "./FilterFields";

type FilterModalProps = Omit<ComponentProps<typeof FilterFields>, "onChange"> & {
  onApply: (filters: ComponentProps<typeof FilterFields>["filters"]) => void;
  onClose: () => void;
};

/** Every filter of the category; nothing changes on the page until "Show listings". */
const FilterModal = ({ filters, fields, onApply, onClose, ...rest }: FilterModalProps) => {
  const [draft, setDraft] = useState(filters);

  return (
    <PopupPortal onClose={onClose}>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: Escape closes it too (PopupPortal) */}
      <div
        className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        onClick={(event) => event.target === event.currentTarget && onClose()}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="filters-title"
          className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-6 sm:px-8 py-6 border-b border-slate-100">
            <div className="flex items-center gap-6">
              <h2 id="filters-title" className="text-xl font-bold font-satoshi">
                Filters
              </h2>
              <button
                type="button"
                onClick={() => setDraft(clearFields(draft, fields))}
                className="text-sm font-medium text-slate-500 hover:text-black underline underline-offset-4"
              >
                Clear all
              </button>
            </div>
            <button
              type="button"
              // biome-ignore lint/a11y/noAutofocus: the keyboard must continue inside the window that just opened.
              autoFocus
              onClick={onClose}
              aria-label="Close filters"
              className="p-2 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          <div className="p-6 sm:p-8 overflow-y-auto">
            <FilterFields fields={fields} filters={draft} onChange={setDraft} {...rest} />
          </div>

          <div className="p-6 sm:p-8 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onApply(draft)}
              className="w-full h-14 bg-[#1A1A1A] text-white font-bold text-sm uppercase rounded-lg hover:bg-black transition-colors"
            >
              Show listings
            </button>
          </div>
        </div>
      </div>
    </PopupPortal>
  );
};

export default FilterModal;
