import { CheckCircle2, Eye, type LucideIcon, Mail } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Feature = { icon: LucideIcon; title: string; description: string; list: string[] };

export const PROPERTY_FEATURES: Feature[] = [
  {
    icon: CheckCircle2,
    title: "Curated Listings Only",
    description:
      "Every listing on MyDubaiBroker is reviewed before it goes live. We prioritize quality, rarity, and relevance - never volume.",
    list: ["Verified submissions", "Selective approvals", "No mass uploads"],
  },
  {
    icon: Eye,
    title: "Find What Matters",
    description:
      "Properties are discovered through curated collections, editorial selections, and refined browsing - designed to surface only what truly matters.",
    list: ["Editor's Choice", "Signature collections", "Focused browsing, no clutter"],
  },
  {
    icon: Mail,
    title: "Direct & Transparent Contact",
    description:
      "Connect directly with verified sellers, brokers, or companies. No middle noise. No duplicated listings.",
    list: ["Direct enquiries", "Verified accounts", "Faster conversations"],
  },
];

export const CAR_FEATURES: Feature[] = [
  {
    icon: CheckCircle2,
    title: "Curated Listings Only",
    description:
      "Every vehicle is reviewed before going live. We focus on rarity, provenance, and condition - not volume.",
    list: ["Verified sellers", "Selective approvals", "No mass dealer uploads"],
  },
  {
    icon: Eye,
    title: "Find What Matters",
    description: "Discover vehicles through editorial selections, not endless filters.",
    list: ["Editor's Choice", "Signature collections", "Focused browsing"],
  },
  {
    icon: Mail,
    title: "Direct & Transparent Contact",
    description: "Speak directly with verified sellers or companies.",
    list: ["No duplicate listings", "No middle noise", "Faster conversations"],
  },
];

/** Three reasons to buy here, under a category's listings. */
export default function ServiceFeatures({ features, className }: { features: Feature[]; className?: string }) {
  return (
    <div className={cn("py-20", className)}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-20">
        {features.map(({ icon: Icon, title, description, list }) => (
          <div key={title} className="flex flex-col items-start text-left">
            <div className="mb-6">
              <Icon className="w-6 h-6 text-gold" strokeWidth={1.5} />
            </div>
            <h3 className="text-xl font-serif text-slate-900 mb-4">{title}</h3>
            <p className="text-slate-500 text-sm font-sans leading-relaxed mb-6">{description}</p>
            <ul className="space-y-2">
              {list.map((item) => (
                <li key={item} className="text-slate-400 text-xs font-sans flex items-center gap-2">
                  <span className="w-1 h-1 bg-slate-300 rounded-full" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
