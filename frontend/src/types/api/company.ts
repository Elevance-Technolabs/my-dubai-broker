import type { CompanyCategory, CompanyStatus, UserRole } from "../enums";
import type { AuditEntry, LeadWorkload, ListingStatusPair, PersonRef, VerifiedTotal } from "./shared";

export type CompanyDocument = {
  id: string;
  companyId: string;
  createdAt: string;
  category: string | null;
  documentType: string;
  fileUrl: string;
  /** Short-lived signed link to the file. */
  viewUrl?: string | null;
  /** Takes the expiry date into account (EXPIRING, EXPIRED). */
  status: string;
  storedStatus?: string;
  documentNumber: string | null;
  issuingAuthority: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  reviewedById: string | null;
};

/** Signed links to a category's documents, by onboarding field (tradeLicenseUrl, reraLicenseUrl...). */
type DocumentLinks = { [field in `${string}Url`]?: string | null };

/** A company as its own team and the platform staff see it. */
export type CompanyRecord = DocumentLinks & {
  id: string;
  createdAt: string;
  onboardingStep: string;
  onboardingCompletedAt: string | null;
  status: CompanyStatus;
  rejectionReason: string | null;
  category: CompanyCategory | null;
  name: string;
  slug: string | null;
  description: string | null;
  address: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  websiteUrl: string | null;
  socialMedia: { twitter?: string; linkedin?: string; instagram?: string } | null;
  companyLogoUrl: string | null;
  coverImageUrl: string | null;
  listingLogoUrl: string | null;
  languages: string[];
  officeHoursStart: string | null;
  officeHoursEnd: string | null;
  timezone: string | null;
  leadSlaMinutes: number;
  assignedReviewerId: string | null;
  documents: CompanyDocument[];
};

export type DashboardLink = { id: string; label: string; href: string };
export type DashboardMetric = DashboardLink & { views: number; enquiries: number; conversionRate: number | null };

/** Backend: companies.dashboard.ts. Null counts are hidden from the user's role. */
export type CompanyDashboard = {
  scope: "company" | "own";
  role: UserRole;
  agent: PersonRef | null;
  team: { id: string; name: string; role: UserRole; active: boolean }[];
  company: { name: string; status: CompanyStatus; leadSlaMinutes: number };
  range: { from: string; to: string };
  counts: {
    live: number;
    draft: number;
    pendingReview: number;
    changesRequired: number;
    rejected: number;
    paused: number;
    unpublished: number;
    soldOut: number;
    changesPending: number;
    expiring: number;
    newEnquiries: number | null;
  };
  performance: {
    views: number;
    impressions: number;
    enquiries: number;
    conversionRate: number | null;
    avgFirstResponseMinutes: number | null;
  };
  actionRequired: {
    key: string;
    title: string;
    description: string;
    count: number;
    items: (DashboardLink & { detail?: string | null })[];
  }[];
  topListings: DashboardMetric[];
  highViewsLowConversion: DashboardMetric[];
  agentResponse: {
    id: string;
    name: string;
    leads: number;
    responseRate: number | null;
    avgFirstResponseMinutes: number | null;
  }[];
  unassignedLeads: number | null;
  todayLeads: (DashboardLink & { stage: string })[] | null;
  overdueLeads: DashboardLink[] | null;
  expiries: {
    days: number;
    listings: (DashboardLink & { date: string })[];
    documents: { id: string; label: string; date: string }[];
  }[];
  recentActivity: { at: string; title: string; detail: string | null; actor: string | null; href: string }[];
};

/** Backend: admin.userProfile.ts. */
export type UserProfile = {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: UserRole;
    banned: boolean;
    banReason: string | null;
    emailVerified: boolean;
    brn: string | null;
    createdAt: string;
    permissions: Record<string, boolean> | null;
    company: (PersonRef & { category: CompanyCategory; status: CompanyStatus; leadSlaMinutes: number }) | null;
    agentProfile: { languages?: string[]; specializations?: string[] } | null;
  };
  lastActiveAt: string | null;
  listings: {
    total: number;
    live: number;
    pending: number;
    rows: ({
      id: string;
      title: string;
      publicRef: string;
      createdAt: string;
      deletedAt: string | null;
    } & ListingStatusPair)[];
  };
  leads: LeadWorkload;
  deals: VerifiedTotal[];
  reviewsDone: number;
  activity: AuditEntry[];
};

/** A colleague's profile, with their enquiries and the work done on them. */
export type TeamMemberProfile = UserProfile & {
  leadRows: {
    id: string;
    customerName: string;
    stage: string;
    createdAt: string;
    firstRespondedAt: string | null;
    nextFollowUpAt: string | null;
    isDuplicate: boolean;
    overdue: boolean;
    listing: { id: string; title: string; publicRef: string };
  }[];
  leadWork: {
    id: string;
    type: string;
    note: string | null;
    metadata: Record<string, string> | null;
    createdAt: string;
    lead: { id: string; customerName: string };
  }[];
};
