import { humanize } from "@/lib/utils/format";

export const CATEGORY_OPTIONS = [
  { value: "REAL_ESTATE", label: "Real Estate" },
  { value: "CARS", label: "Cars" },
  { value: "YACHTS", label: "Yachts" },
  { value: "PRIVATE_AVIATION", label: "Private Aviation" },
  { value: "COLLECTIBLES", label: "Collectibles" },
];

export const OFFERING_OPTIONS = [
  { value: "SALE", label: "For Sale" },
  { value: "LONG_TERM_RENT", label: "Long-Term Rent" },
  { value: "SHORT_TERM_RENT", label: "Short-Term Rent" },
  { value: "OFF_PLAN", label: "Off-Plan" },
  { value: "CHARTER", label: "Charter" },
  { value: "PRICE_ON_REQUEST", label: "Price on Request" },
];

const ASSET_TYPE_LABEL_OVERRIDES: Record<string, string> = {
  SUV: "SUV",
  WINE_SPIRITS: "Wine & Spirits",
  COINS_STAMPS: "Coins & Stamps",
};

export const ASSET_TYPE_OPTIONS = [
  "APARTMENT",
  "VILLA",
  "TOWNHOUSE",
  "PENTHOUSE",
  "OFFICE",
  "RETAIL",
  "WAREHOUSE",
  "LAND",
  "SEDAN",
  "SUV",
  "SPORTS_CAR",
  "CONVERTIBLE",
  "TRUCK",
  "VAN",
  "MOTORCYCLE",
  "MOTOR_YACHT",
  "SAILING_YACHT",
  "SUPER_YACHT",
  "SPEED_BOAT",
  "CATAMARAN",
  "JET",
  "HELICOPTER",
  "TURBOPROP",
  "WATCH",
  "ART",
  "JEWELLERY",
  "HANDBAG",
  "WINE_SPIRITS",
  "COINS_STAMPS",
  "OTHER_COLLECTIBLE",
].map((v) => ({ value: v, label: ASSET_TYPE_LABEL_OVERRIDES[v] ?? humanize(v) }));

const APPROVAL_LABELS: Record<string, string> = { SUBMITTED: "Pending review", PENDING_REVIEW: "In review" };

export const APPROVAL_OPTIONS = [
  "DRAFT",
  "SUBMITTED",
  "PENDING_REVIEW",
  "CHANGES_REQUIRED",
  "APPROVED",
  "REJECTED",
].map((v) => ({
  value: v,
  label: APPROVAL_LABELS[v] ?? humanize(v),
}));

export const PUBLICATION_OPTIONS = ["UNPUBLISHED", "SCHEDULED", "LIVE", "PAUSED", "EXPIRED", "SOLD_OUT", "DELETED"].map(
  (v) => ({
    value: v,
    label: humanize(v),
  }),
);

export const COMPANY_STATUS_OPTIONS = [
  "DRAFT",
  "SUBMITTED",
  "PENDING_REVIEW",
  "CHANGES_REQUIRED",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
].map((v) => ({
  value: v,
  label: humanize(v),
}));

export const LEAD_STAGE_OPTIONS = ["NEW", "CONTACTED", "QUALIFIED", "APPOINTMENT", "NEGOTIATION", "WON", "LOST"].map(
  (v) => ({
    value: v,
    label: humanize(v),
  }),
);

export const DOCUMENT_LABELS: Record<string, string> = {
  trade_license: "Real estate trade license",
  rera_license: "RERA license",
  emirates_id: "Owner Emirates ID",
  passport: "Owner passport",
  car_trade_license: "Car trade license",
  car_dealer_license: "Car dealer license",
  showroom_registration: "Showroom registration",
  marine_trade_license: "Marine trade license",
  boat_dealer_certificate: "Boat dealer certificate",
  aviation_dealer_license: "Aviation dealer license",
  aoc_operator_document: "AOC / operator document",
  collectibles_trade_license: "Collectibles trade license",
  consignment_authority: "Ownership / consignment authority",
};

/** Category code to its name, e.g. REAL_ESTATE to "Real Estate". */
export const CATEGORY_NAMES: Record<string, string> = Object.fromEntries(
  CATEGORY_OPTIONS.map((option) => [option.value, option.label]),
);
