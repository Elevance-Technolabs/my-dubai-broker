import type { ApprovalStatus, CompanyCategory } from "./enums";

/** Mirrors Prisma's PublicationStatus. */
export type PublicationStatus = "UNPUBLISHED" | "SCHEDULED" | "LIVE" | "PAUSED" | "EXPIRED" | "DELETED" | "SOLD_OUT";

export type ListingPricing = {
  offeringType: string;
  offeringLabel: string;
  currency: string;
  priceOnRequest: boolean;
  negotiable: boolean;
  salePrice?: number;
  annualRent?: number;
  monthlyRent?: number;
  dailyRate?: number;
  charterRate?: number;
};

export type ListingLocation = {
  country: string | null;
  city: string | null;
  area: string | null;
  address?: string | null;
  lat: number | null;
  lng: number | null;
  operatingBase: string | null;
  hideExactLocation: boolean;
};

export type PendingChange = { field: string; label: string; from: string; to: string };

/** A listing as the API returns it (backend: listings.mapper.ts, `mapToListing`). */
export type ListingRecord = {
  id: string;
  publicRef: string;
  internalRef: string | null;
  licenseNumber: string | null;
  title: string;
  slug: string;
  description: string;
  category: CompanyCategory;
  categoryLabel: string;
  assetType: string;
  approvalStatus: ApprovalStatus;
  approvalLabel: string;
  publicationStatus: PublicationStatus;
  publicationLabel: string;
  isFlagged: boolean;
  adminRejectionReason: string | null;
  pricing: ListingPricing;
  location: ListingLocation;
  media: {
    coverImageUrl?: string;
    photos: string[];
    floorPlans: string[];
    video: string | null;
    vrTour: string | null;
  };
  availability: { isAvailable: boolean; confirmedAt: string; nextConfirmDue: string } | null;
  quality: { score: number; rating: string; calculatedAt: string } | null;
  visibility: {
    level: string;
    percentile: number;
    rank: number;
    totalCompeting: number;
    calculatedAt: string;
  } | null;
  /** The number visitors can call; null when it is not shown. */
  agentPhone: string | null;
  /** The contact details as saved; only the company and platform staff get them. */
  contact?: {
    name: string | null;
    email: string | null;
    phone: string | null;
    showPhone: boolean;
    /** The platform keeps the number off the website, whatever the company chose. */
    phoneBlocked: boolean;
  };
  company?: { id: string; name: string; slug: string; logoUrl: string | null };
  agent?: { id: string; name: string; email?: string; image: string | null };
  timestamps: {
    createdAt: string;
    updatedAt: string;
    submittedAt: string | null;
    reviewedAt: string | null;
    publishedAt: string | null;
    expiresAt: string | null;
    deletedAt: string | null;
  };
  deleted: { at: string; byName: string | null } | null;
  pendingChanges: { at: string; changes: PendingChange[] } | null;
  /** The category's own fields (make, bedrooms, lengthFt...). */
  details: Record<string, unknown>;
};
