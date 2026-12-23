import type { CompanyCategory, CompanyStatus, UserRole } from "../enums";
import type { CompanyDocument, CompanyRecord } from "./company";
import type {
  AuditEntry,
  CountByStatus,
  LeadWorkload,
  ListingStatusPair,
  Pagination,
  PersonRef,
  PersonWithEmail,
  VerifiedTotal,
} from "./shared";

export type AdminCompanyRow = CompanyRecord & {
  users: (PersonWithEmail & { phone: string | null })[];
  documents: CompanyDocument[];
  assignedReviewer: PersonRef | null;
  _count: { listings: number };
  ageHours: number;
  overdue: boolean;
};
export type AdminCompanies = {
  companies: AdminCompanyRow[];
  summary: { overdue: number };
  pagination: Pagination;
};

export type ReviewNote = {
  id: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
  author: PersonRef;
};

export type AdminTeamMember = PersonWithEmail & {
  role: UserRole;
  phone: string | null;
  banned: boolean;
  createdAt: string;
};

export type AdminCompanyDetail = CompanyRecord & {
  users: AdminTeamMember[];
  documents: CompanyDocument[];
  invitations: { id: string; email: string; role: UserRole; createdAt: string; expiresAt: string }[];
  statusHistory: {
    id: string;
    entityType: string;
    fromStatus: string | null;
    toStatus: string;
    reason: string | null;
    actorName: string | null;
    createdAt: string;
  }[];
  reviewNotes: ReviewNote[];
  assignedReviewer: PersonRef | null;
  _count: { listings: number; leads: number };
};

/** Backend: admin.company360.ts. */
export type Company360 = {
  company: AdminCompanyDetail;
  team: (AdminTeamMember & {
    lastActiveAt?: string | null;
    listings: { total: number; live: number };
    leads: { total: number; open: number; avgFirstResponseMinutes: number | null };
  })[];
  listings: {
    counts: Record<Company360ListingState, number>;
    rows: ({
      id: string;
      title: string;
      publicRef: string;
      category: CompanyCategory;
      state: Company360ListingState;
      hasPendingChanges: boolean;
      photo: string | null;
      price: number | null;
      currency: string;
      agent: PersonRef | null;
      leads: number;
      createdAt: string;
    } & ListingStatusPair)[];
  };
  leads: LeadWorkload & {
    recent: {
      id: string;
      customerName: string;
      stage: string;
      createdAt: string;
      firstRespondedAt: string | null;
      listing: { title: string; publicRef: string };
      assignedTo: { name: string } | null;
    }[];
  };
  deals: {
    totals: VerifiedTotal[];
    claims: {
      id: string;
      dealType: string;
      value: number;
      currency: string;
      status: string;
      createdAt: string;
      listing: { title: string };
      agent: { name: string };
    }[];
  };
  timeline: (AuditEntry & { kind: string })[];
};
export type Company360ListingState = "live" | "pending" | "paused" | "soldOut" | "rejected" | "deleted";

export type AdminUserRow = PersonWithEmail & {
  role: UserRole;
  companyId: string | null;
  banned: boolean;
  banReason: string | null;
  createdAt: string;
  lastActiveAt?: string | null;
  company: PersonRef | null;
  isPlatformStaff: boolean;
};
export type AdminUsers = { users: AdminUserRow[]; pagination: Pagination };

/** A row of the admin listings table (backend: listings.admin.ts). */
export type AdminListingRow = ListingStatusPair & {
  id: string;
  thumbnail: string | null;
  title: string;
  publicRef: string;
  internalRef: string | null;
  location: string | null;
  category: CompanyCategory;
  categoryLabel: string;
  offeringType: string;
  offeringLabel: string;
  assetType: string;
  assetTypeLabel: string;
  price: number | null;
  priceOnRequest: boolean;
  currency: string;
  company: PersonRef | null;
  owner: string | null;
  assignedUser: PersonWithEmail | null;
  reviewer: PersonRef | null;
  reviewerAssigned: boolean;
  approvalLabel: string;
  publicationLabel: string;
  adminRejectionReason: string | null;
  actionRequired: string | null;
  views: number;
  enquiries: number;
  conversionRate: number | null;
  qualityScore: number | null;
  qualityRating: string | null;
  visibilityLevel: string | null;
  visibilityBand: string | null;
  lastCalculatedAt: string | null;
  availability: { isAvailable: boolean; confirmedAt: string; nextConfirmDue: string } | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  ageHours: number | null;
  overdue: boolean;
  pendingChanges: boolean;
  permitPending: boolean;
  flags: string[];
};
export type AdminListings = {
  listings: AdminListingRow[];
  summary: { overdue: number; unassigned: number; flagged: number };
  pagination: Pagination;
};

export type AdminLeadRow = {
  id: string;
  stage: string;
  createdAt: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  isDuplicate: boolean;
  firstRespondedAt: string | null;
  lastActivityAt: string | null;
  nextFollowUpAt: string | null;
  sourcePage: string | null;
  sourceForm: string | null;
  utmSource: string | null;
  company: PersonRef & { leadSlaMinutes: number };
  listing: { id: string; title: string; publicRef: string; category: CompanyCategory };
  assignedTo: (PersonRef & { banned: boolean }) | null;
  slaMinutes: number;
  responseMinutes: number | null;
  overdueMinutes: number | null;
  followUpOverdue: boolean;
  overdue: boolean;
  respondedWithinSla: boolean;
  windowClosed: boolean;
};
export type AdminLeads = {
  leads: AdminLeadRow[];
  summary: {
    total: number;
    newLeads: number;
    unassigned: number;
    overdue: number;
    duplicates: number;
    avgFirstResponseMinutes: number | null;
    responseRate: number | null;
    byStage: CountByStatus;
    followUpsOverdue: number;
    agents: PersonRef[];
    sources: string[];
  };
  pagination: Pagination;
};

export type AlertThresholds = {
  unassignedLeadMinutes: number;
  followUpGraceMinutes: number;
  reviewOverdueHours: number;
};
export type QualityRule = {
  component: string;
  label: string;
  maxPoints: number;
  isActive: boolean;
  version: number;
  checks: { field: string; label: string; points: number; minCount?: number; minLength?: number }[];
};
export type RankingRule = { component: string; label: string; weight: number; isActive: boolean; version: number };
export type Configuration = {
  alerts: AlertThresholds;
  developers: string[];
  quality: QualityRule[];
  ranking: RankingRule[];
  history: AuditEntry[];
};

/** Result of saving scoring rules: every listing is scored again. */
export type RulesSaved = { version: number; recalculated: { listings: number } };

export type AuditLogEntry = {
  id: string;
  createdAt: string;
  actorId: string;
  companyId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  previousValue: unknown;
  newValue: unknown;
  reason: string | null;
  requestRef: string | null;
  ipAddress: string | null;
  actor: (PersonWithEmail & { role: UserRole }) | null;
  severity: "major" | "minor";
  recordLabel: string | null;
  companyName: string | null;
};
export type AuditLog = { entries: AuditLogEntry[]; actors: PersonWithEmail[]; pagination: Pagination };

export type ReportSummary = {
  generatedAt: string;
  range: { from: string; to: string };
  companies: { byStatus: CountByStatus; newInRange: number };
  listings: {
    byApproval: CountByStatus;
    byPublication: CountByStatus;
    byCategory: CountByStatus;
    newInRange: number;
  };
  leads: {
    total: number;
    duplicates: number;
    byStage: CountByStatus;
    responseRate: number | null;
    avgFirstResponseMinutes: number | null;
    qualifiedRate: number | null;
    won: number;
    lost: number;
  };
  performance: {
    impressions: number;
    views: number;
    contacts: number;
    enquiries: number;
    clickThroughRate: number | null;
    conversionRate: number | null;
  };
  topListings: {
    id: string;
    title: string;
    publicRef: string;
    company: string;
    views: number;
    enquiries: number;
    conversionRate: number | null;
  }[];
  daily: { date: string; views: number; enquiries: number }[];
  funnel: { key: string; label: string; count: number }[];
  companyComparison: (ComparisonRow & { liveListings: number })[];
  agentComparison: ComparisonRow[];
  verifiedDeals: { totals: VerifiedTotal[]; byStatus: CountByStatus };
  exceptions: Record<
    | "overdueResponses"
    | "overdueFollowUps"
    | "reviewsOverdue"
    | "availabilityOverdue"
    | "expiredButLive"
    | "rejectedDeals",
    number
  >;
};
export type ComparisonRow = PersonRef & {
  enquiries: number;
  responseRate: number | null;
  avgFirstResponseMinutes: number | null;
  won: number;
  verifiedDeals: number;
};
export type { CompanyStatus };
