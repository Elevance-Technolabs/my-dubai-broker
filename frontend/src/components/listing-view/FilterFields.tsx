"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import RangeSlider from "@/components/ui/RangeSlider";
import type { CategorySlug } from "@/data/categories";
import { ASSET_TYPE_OPTIONS } from "@/data/filterOptions";
import {
  BEDROOMS,
  CATEGORY_FILTERS,
  FIELD_LABELS,
  type FilterField,
  LENGTHS,
  RANGES,
  SIZES,
  yearStops,
} from "@/data/listingFilters";
import { featuresOf, type VisitorFilters } from "@/lib/listingFilters";
import { cn } from "@/lib/utils/cn";
import { fmtNumber } from "@/lib/utils/format";

const SQFT_PER_SQM = 10.7639;
const UNIT_CLASS = "px-4 py-2 text-[10px] font-bold uppercase";

const compactAed = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const fmtAed = (value: number) => `AED ${compactAed.format(value)}`;

type Option = { value: string; label: string };

/** Ticks any number of options; nothing ticked means "all". */
const CheckList = ({
  options,
  selected = [],
  onChange,
}: {
  options: Option[];
  selected?: string[];
  onChange: (selected: string[] | undefined) => void;
}) => {
  const toggle = (value: string) => {
    const next = selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value];
    onChange(next.length ? next : undefined);
  };

  return (
    <div className="grid grid-cols-2 gap-4">
      {options.map(({ value, label }) => (
        <label key={value} className="flex items-center gap-3 group cursor-pointer">
          <input
            type="checkbox"
            className="sr-only"
            checked={selected.includes(value)}
            onChange={() => toggle(value)}
          />
          <span className="w-5 h-5 shrink-0 border border-slate-300 rounded group-hover:border-black group-has-focus-visible:ring-2 group-has-focus-visible:ring-gold transition-colors flex items-center justify-center">
            <span className="w-2.5 h-2.5 bg-black rounded-sm opacity-0 group-has-checked:opacity-100" />
          </span>
          <span className="text-sm text-slate-700 font-sans">{label}</span>
        </label>
      ))}
    </div>
  );
};

/** "At least" choices such as 3+; pressing the chosen one again clears it. */
const AtLeast = ({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: number[];
  selected?: number;
  onChange: (value: number | undefined) => void;
}) => (
  <div className="flex flex-wrap gap-2">
    {options.map((option) => (
      <button
        type="button"
        key={option}
        aria-pressed={option === selected}
        aria-label={`${label}: ${fmtNumber(option)} or more`}
        onClick={() => onChange(option === selected ? undefined : option)}
        className={cn(
          "min-w-10 h-10 px-2 flex items-center justify-center rounded text-sm font-sans transition-colors",
          option === selected ? "bg-dark text-white" : "text-slate-700 hover:bg-slate-100 hover:text-black",
        )}
      >
        {fmtNumber(option)}+
      </button>
    ))}
  </div>
);

const SizeFields = ({ filters, onChange }: Pick<FilterFieldsProps, "filters" | "onChange">) => {
  // Sizes are kept in square feet; the unit only changes how they read.
  const [isMetric, setIsMetric] = useState(false);
  const fmtSize = (sqft: number) =>
    isMetric ? `${fmtNumber(Math.round(sqft / SQFT_PER_SQM))} sq.m.` : `${fmtNumber(sqft)} sq.ft.`;
  const { minSize = 0, maxSize = Number.POSITIVE_INFINITY } = filters;
  const selects = [
    { key: "minSize", label: "Smallest size", none: "No Min", options: SIZES.filter((size) => size < maxSize) },
    { key: "maxSize", label: "Largest size", none: "No Max", options: SIZES.filter((size) => size > minSize) },
  ] as const;

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        {selects.map(({ key, label, none, options }) => (
          <div key={key} className="relative">
            <select
              aria-label={label}
              value={filters[key] ?? ""}
              onChange={(event) => onChange({ ...filters, [key]: Number(event.target.value) || undefined })}
              className="w-full h-12 px-4 border border-slate-200 rounded text-sm font-sans appearance-none bg-transparent focus:outline-none focus:border-black"
            >
              <option value="">{none}</option>
              {options.map((size) => (
                <option key={size} value={size}>
                  {fmtSize(size)}
                </option>
              ))}
            </select>
            <ChevronDown
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              size={16}
            />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between mt-6">
        <span className="text-xs font-medium text-slate-600 font-sans">Property size</span>
        <div className="flex border border-slate-200 rounded overflow-hidden">
          {[true, false].map((metric) => (
            <button
              key={String(metric)}
              type="button"
              aria-pressed={metric === isMetric}
              onClick={() => setIsMetric(metric)}
              className={cn(UNIT_CLASS, metric === isMetric ? "bg-[#232B38] text-white" : "hover:bg-slate-50")}
            >
              {metric ? "SQ.M." : "SQ.FT."}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};

type FilterFieldsProps = {
  category: CategorySlug;
  fields: FilterField[];
  filters: VisitorFilters;
  /** The brands that have listings. */
  brands: string[];
  onChange: (filters: VisitorFilters) => void;
};

/** The controls themselves: all of them in the filter window, one in a quick filter. */
const FilterFields = ({ category, fields, filters, brands, onChange }: FilterFieldsProps) => {
  const set = (changes: VisitorFilters) => onChange({ ...filters, ...changes });

  const control = (field: FilterField) => {
    switch (field) {
      case "type":
        return (
          <CheckList
            options={ASSET_TYPE_OPTIONS.filter(({ value }) => CATEGORY_FILTERS[category].assetTypes.includes(value))}
            selected={filters.assetTypes}
            onChange={(assetTypes) => set({ assetTypes })}
          />
        );
      case "brand":
        return (
          <CheckList
            options={brands.map((name) => ({ value: name, label: name }))}
            selected={filters.brands}
            onChange={(selected) => set({ brands: selected })}
          />
        );
      case "price":
        return (
          <RangeSlider
            label="Price"
            stops={CATEGORY_FILTERS[category].prices}
            min={filters.minPrice}
            max={filters.maxPrice}
            format={fmtAed}
            onChange={({ min, max }) => set({ minPrice: min, maxPrice: max })}
          />
        );
      case "year":
        return (
          <RangeSlider
            label="Year"
            stops={yearStops()}
            min={filters.minYear}
            max={filters.maxYear}
            format={String}
            onChange={({ min, max }) => set({ minYear: min, maxYear: max })}
          />
        );
      case "length":
        return (
          <RangeSlider
            label="Length"
            stops={LENGTHS}
            min={filters.minLength}
            max={filters.maxLength}
            format={(feet) => `${feet} ft`}
            onChange={({ min, max }) => set({ minLength: min, maxLength: max })}
          />
        );
      case "size":
        return <SizeFields filters={filters} onChange={onChange} />;
      case "beds":
        return (
          <AtLeast
            label="Bedrooms"
            options={BEDROOMS}
            selected={filters.minBedrooms}
            onChange={(minBedrooms) => set({ minBedrooms })}
          />
        );
      case "range":
        return (
          <AtLeast
            label="Nautical miles"
            options={RANGES}
            selected={filters.minRange}
            onChange={(minRange) => set({ minRange })}
          />
        );
      case "amenities":
      case "lifestyle":
        return (
          <CheckList
            options={featuresOf(field)}
            selected={filters.features}
            onChange={(features) => set({ features })}
          />
        );
    }
  };

  const units: Partial<Record<FilterField, string>> = { price: "AED", range: "Nautical miles" };

  return (
    <div className="space-y-10">
      {fields.map((field) => (
        <fieldset key={field}>
          <legend className="float-left text-xs font-bold uppercase tracking-widest font-satoshi">
            {FIELD_LABELS[field]}
          </legend>
          <span className="float-right text-xs font-medium text-slate-500">{units[field]}</span>
          <div className="clear-both pt-6">{control(field)}</div>
        </fieldset>
      ))}
    </div>
  );
};

export default FilterFields;
