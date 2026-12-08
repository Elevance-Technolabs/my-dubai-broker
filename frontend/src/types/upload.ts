export type UploadContext =
  | "listing-photo"
  | "company-logo"
  | "company-cover"
  | "company-listing-logo"
  | "company-document"
  /** Private proof for a closed-deal claim. */
  | "deal-evidence"
  /** A Real Estate listing's permit (PDF, private). */
  | "listing-permit"
  | "product-image";

export interface PresignedUpload {
  uploadId: string;
  uploadUrl: string;
  key: string;
  expiresIn: number;
}

export interface UploadResult {
  uploadId: string;
  key: string;
}
