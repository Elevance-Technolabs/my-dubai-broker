import { Anchor, Car, Gem, Home, type LucideIcon, Plane } from "lucide-react";
import type { AssetCategory } from "@/lib/schemas/onboardingSchema";

/** How each category looks in the wizard. */
export const CATEGORY_SECTIONS: Record<AssetCategory, { icon: LucideIcon; heading: string; iconClassName: string }> = {
  "Real Estate": { icon: Home, heading: "Real Estate Verification", iconClassName: "bg-gold/10 text-gold" },
  Cars: { icon: Car, heading: "Cars Verification", iconClassName: "bg-blue-50 text-blue-500" },
  Yachts: { icon: Anchor, heading: "Lifestyle Verification", iconClassName: "bg-indigo-50 text-indigo-500" },
  "Private Aviation": {
    icon: Plane,
    heading: "Lifestyle Verification",
    iconClassName: "bg-indigo-50 text-indigo-500",
  },
  Collectibles: { icon: Gem, heading: "Collectibles Verification", iconClassName: "bg-amber-50 text-amber-600" },
};
