import type { ListingPricing } from "@/types/listingRecord";
import { fmtMoney } from "./format";

/** The amount a listing shows and its unit: sale price first, then the rent or charter rate. */
export const resolveListingPrice = (p: Partial<ListingPricing>): { amount?: number; suffix: string } => {
  if (p.salePrice != null) return { amount: p.salePrice, suffix: "" };
  if (p.annualRent != null) return { amount: p.annualRent, suffix: " / yr" };
  if (p.monthlyRent != null) return { amount: p.monthlyRent, suffix: " / mo" };
  if (p.dailyRate != null) return { amount: p.dailyRate, suffix: " / day" };
  if (p.charterRate != null) return { amount: p.charterRate, suffix: " / hr" };
  return { suffix: "" };
};

/** The price as the panel shows it, e.g. "AED 1,200,000". */
export const fmtListingPrice = (pricing: ListingPricing) => {
  const { amount } = resolveListingPrice(pricing);
  if (pricing.priceOnRequest || amount == null) return "Price on Request";
  return fmtMoney(amount, pricing.currency);
};
