import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const STEP_TITLES = ["Category", "Verification", "Profile"];

/** How much of the form is filled in, and which step the seller is on. */
export default function StepProgress({ currentStep, percent }: { currentStep: number; percent: number }) {
  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Onboarding Progress</span>
        <span className="text-[10px] uppercase tracking-widest text-slate-900 font-bold">{percent}% Complete</span>
      </div>
      <div className="mb-14 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full bg-gold transition-all duration-500 rounded-full" style={{ width: `${percent}%` }} />
      </div>

      <div className="mb-20">
        <div className="flex items-center justify-between mb-8">
          {STEP_TITLES.map((title, index) => {
            const step = index + 1;
            return (
              <div key={title} className="flex flex-col items-center flex-1 relative">
                {step !== 1 && (
                  <div
                    className={cn(
                      "absolute top-5 -left-1/2 w-full h-[2px] -translate-y-1/2 z-0",
                      currentStep >= step ? "bg-gold" : "bg-slate-100",
                    )}
                  />
                )}
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm z-10 transition-all duration-500",
                    currentStep === step
                      ? "bg-slate-900 text-white shadow-xl scale-110"
                      : currentStep > step
                        ? "bg-gold text-white"
                        : "bg-slate-50 text-slate-300 border border-slate-100",
                  )}
                >
                  {currentStep > step ? <Check size={18} strokeWidth={3} /> : step}
                </div>
                <span
                  className={cn(
                    "mt-3 text-[10px] uppercase tracking-widest font-bold transition-colors duration-500",
                    currentStep >= step ? "text-slate-900" : "text-slate-300",
                  )}
                >
                  {title}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
