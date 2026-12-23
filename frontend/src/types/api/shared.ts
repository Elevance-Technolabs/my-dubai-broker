import type { ApprovalStatus, CompanyCategory } from "../enums";
import type { PublicationStatus } from "../listingRecord";

export type Pagination = { total: number; page: number; limit: number; totalPages: number };
export type PersonRef = { id: string; name: string };
export type PersonWithEmail = PersonRef & { email: string };
export type CountByStatus = Record<string, number>;

/** The filters of an admin list, as query parameters. */
export type QueryFilters = Record<string, string | number | boolean | undefined>;

export type AuditEntry = {
  at: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: string | null;
  reason: string | null;
  previousValue: unknown;
  newValue: unknown;
};

export type VerifiedTotal = { dealType: string; currency: string; count: number; value: number };

export type LeadWorkload = {
  periodDays: number;
  total: number;
  open: number;
  byStage: CountByStatus;
  slaMinutes: number;
  avgFirstResponseMinutes: number | null;
  responseRate: number | null;
  overdue: number;
  followUpsOverdue: number;
};

export type ListingStatusPair = { approvalStatus: ApprovalStatus; publicationStatus: PublicationStatus };
export type { ApprovalStatus, CompanyCategory, PublicationStatus };
