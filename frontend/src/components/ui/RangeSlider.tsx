"use client";

import { cn } from "@/lib/utils/cn";

interface RangeSliderProps {
  /** Its name for screen readers, e.g. "Price". */
  label: string;
  /** The values the handles stop at, smallest first; the two ends mean "no limit". */
  stops: number[];
  min?: number;
  max?: number;
  format: (value: number) => string;
  onChange: (range: { min?: number; max?: number }) => void;
}

const INPUT_CLASS = cn(
  "absolute inset-0 w-full h-full appearance-none bg-transparent pointer-events-none focus:outline-none",
  "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-5",
  "[&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white",
  "[&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-black [&::-webkit-slider-thumb]:cursor-pointer",
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4",
  "[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2",
  "[&::-moz-range-thumb]:border-black [&::-moz-range-thumb]:cursor-pointer",
  "focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-gold",
);

/** A slider with two handles, for a smallest and a largest value. */
const RangeSlider = ({ label, stops, min, max, format, onChange }: RangeSliderProps) => {
  // Position 0 is "no minimum", the last one "no maximum", those between are the stops.
  const last = stops.length + 1;
  const stopFrom = (value: number) => {
    const index = stops.findIndex((stop) => stop >= value);
    return index === -1 ? stops.length : index + 1;
  };
  const low = min === undefined ? 0 : stopFrom(min);
  const high = max === undefined ? last : stopFrom(max);
  const minText = min === undefined ? "No Min" : format(min);
  const maxText = max === undefined ? "No Max" : format(max);

  const moveTo = (nextLow: number, nextHigh: number) =>
    onChange({
      min: nextLow === 0 ? undefined : stops[nextLow - 1],
      max: nextHigh === last ? undefined : stops[nextHigh - 1],
    });

  return (
    <div>
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-slate-200" />
        <div
          className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-black"
          style={{ left: `${(low / last) * 100}%`, right: `${100 - (high / last) * 100}%` }}
        />
        <input
          type="range"
          aria-label={`Lowest ${label.toLowerCase()}`}
          aria-valuetext={minText}
          min={0}
          max={last}
          value={low}
          onChange={(event) => moveTo(Math.min(Number(event.target.value), high - 1), high)}
          // At the far right both handles meet; the lower one must stay on top to be moved back.
          className={cn(INPUT_CLASS, low > last / 2 && "z-10")}
        />
        <input
          type="range"
          aria-label={`Highest ${label.toLowerCase()}`}
          aria-valuetext={maxText}
          min={0}
          max={last}
          value={high}
          onChange={(event) => moveTo(low, Math.max(Number(event.target.value), low + 1))}
          className={INPUT_CLASS}
        />
      </div>
      <div className="flex justify-between mt-3 text-xs text-slate-500 font-sans">
        <span>{minText}</span>
        <span>{maxText}</span>
      </div>
    </div>
  );
};

export default RangeSlider;
