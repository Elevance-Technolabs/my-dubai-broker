import type { CompanyCategory } from "@/types/enums";

const CATEGORY_BY_PATH: Record<string, CompanyCategory> = {
  cars: "CARS",
  automotive: "CARS",
  yachts: "YACHTS",
  jets: "PRIVATE_AVIATION",
  helicopters: "PRIVATE_AVIATION",
};

/** The listing category behind /category/[type] and /all-listings/[type]; real estate unless named otherwise. */
export const categoryForPath = (type: string): CompanyCategory => CATEGORY_BY_PATH[type] ?? "REAL_ESTATE";
