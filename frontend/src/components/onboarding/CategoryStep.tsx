"use client";
"use no memo";

import { Check } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { assetCategories, type OnboardingValues } from "@/lib/schemas/onboardingSchema";
import { cn } from "@/lib/utils/cn";
import type { OnboardingDict } from "@/types/dictionary";
import { CATEGORY_SECTIONS } from "./categorySections";

/** Step 1: the one category the company sells in. */
export default function CategoryStep({ t }: { t: OnboardingDict["steps"]["step1"] }) {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<OnboardingValues>();
  const selected = watch("category");

  return (
    <div className="animate-fade-in-up">
      <h2 className="text-3xl font-canela text-slate-900 mb-4">{t.title}</h2>
      <p className="text-slate-500 mb-10 font-satoshi">{t.description}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {assetCategories.map((category) => {
          const isSelected = selected === category;
          const { icon: Icon } = CATEGORY_SECTIONS[category];
          return (
            <label
              key={category}
              className={cn(
                "flex items-center p-6 border rounded-xl cursor-pointer transition-all duration-300 group",
                isSelected
                  ? "border-gold bg-gold/5 shadow-sm"
                  : "border-slate-100 hover:border-slate-200 hover:bg-slate-50",
              )}
            >
              <input
                type="radio"
                name="category"
                value={category}
                className="sr-only"
                checked={isSelected}
                onChange={() => setValue("category", category, { shouldValidate: true })}
              />
              <div
                className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center mr-5 transition-all duration-500",
                  isSelected
                    ? "bg-gold text-white shadow-lg shadow-gold/20"
                    : "bg-slate-50 text-slate-400 group-hover:bg-slate-100 group-hover:text-slate-600",
                )}
              >
                <Icon size={24} strokeWidth={1.5} />
              </div>
              <div className="flex-1">
                <span
                  className={cn(
                    "font-bold block transition-colors",
                    isSelected ? "text-slate-900" : "text-slate-600 group-hover:text-slate-900",
                  )}
                >
                  {category}
                </span>
                <span className="text-[10px] text-slate-400 uppercase tracking-widest font-medium">
                  {isSelected ? "Selected" : "Click to select"}
                </span>
              </div>
              <div
                className={cn(
                  "w-6 h-6 rounded-full border flex items-center justify-center transition-colors shadow-sm",
                  isSelected ? "bg-gold border-gold text-white" : "border-slate-200 bg-white",
                )}
              >
                {isSelected && <Check size={12} strokeWidth={4} />}
              </div>
            </label>
          );
        })}
      </div>
      {errors.category && <p className="text-red-500 text-xs mt-2">{errors.category.message}</p>}
    </div>
  );
}
