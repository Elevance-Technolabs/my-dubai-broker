import { type ApiResponse, apiRequest } from "@/core/api";
import { UploadService } from "@/services/upload.service";

/** One permit as the API returns it (never on the public website). */
export interface Permit {
  id: string;
  number: string;
  /** Last valid day, YYYY-MM-DD (a Dubai date). */
  expiresOn: string;
  status: "PENDING" | "ACTIVE" | "REJECTED" | "SUPERSEDED";
  expired: boolean;
  /** Whole days until the last valid day (0 = ends today, negative = ended). */
  daysLeft: number;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  /** Short-lived signed link to the PDF. */
  documentUrl: string;
}

export interface ListingPermits {
  /** Only Real Estate listings have a permit. */
  required: boolean;
  current: Permit | null;
  pending: Permit | null;
  rejected: Permit | null;
}

export interface PermitFormValues {
  number: string;
  document: File;
  /** YYYY-MM-DD */
  expiresOn: string;
}

const PERMIT_MAX_BYTES = 5 * 1024 * 1024;

/** Why a chosen permit file cannot be used, or null. */
export const permitFileProblem = (file: File) =>
  file.type !== "application/pdf"
    ? "The permit document must be a PDF."
    : file.size > PERMIT_MAX_BYTES
      ? "The permit document must be 5 MB or smaller."
      : null;

/** Uploads the permit PDF (private) and returns what the listing API expects. */
export const uploadPermit = async ({ number, document, expiresOn }: PermitFormValues) => {
  const { uploadId } = await UploadService.uploadImage(document, {
    documents: true,
    context: "listing-permit",
    optimize: false,
  });
  return { number: number.trim(), documentUploadId: uploadId, expiresOn };
};

export const permitService = {
  get: (listingId: string): Promise<ApiResponse<ListingPermits>> =>
    apiRequest<ListingPermits>(`/listings/${listingId}/permit`),

  /** The company sends a renewed (or corrected) permit for review. */
  submit: async (listingId: string, values: PermitFormValues): Promise<ApiResponse<{ id: string }>> => {
    const permit = await uploadPermit(values);
    return apiRequest<{ id: string }>(`/listings/${listingId}/permit`, {
      method: "POST",
      body: JSON.stringify(permit),
    });
  },

  approve: (listingId: string) => apiRequest<null>(`/listings/${listingId}/permit/approve`, { method: "POST" }),

  reject: (listingId: string, reason: string) =>
    apiRequest<null>(`/listings/${listingId}/permit/reject`, { method: "POST", body: JSON.stringify({ reason }) }),
};

// ─── Dates: permits end on a Dubai calendar day ───────────────

/** Today in Dubai (UTC+4), as YYYY-MM-DD. */
export const dubaiToday = () => new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** The earliest end date a new permit can have: tomorrow in Dubai. */
export const earliestPermitEnd = () => {
  const d = new Date(`${dubaiToday()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

export const formatPermitDate = (value: string) =>
  new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
