import type { PersonRef } from "./shared";

export type ScoreAction = { component: string; action: string; points: number };

export type ListingPerformance = {
  impressions: number;
  views: number;
  contacts: number;
  enquiries: number;
  clickThroughRate: number | null;
  conversionRate: number | null;
};

export type ListingHistoryEvent = {
  type: string;
  at: string;
  actor: string | null;
  title: string;
  detail: string | null;
};

export type InsightLead = {
  id: string;
  customerName: string;
  stage: string;
  createdAt: string;
  isDuplicate: boolean;
  firstRespondedAt: string | null;
  assignedTo: PersonRef | null;
};

/** Quality, visibility, performance, leads and history of one listing (backend: listings.insights.ts). */
export type ListingInsights = {
  listingId: string;
  reviewer: PersonRef | null;
  availability: {
    isAvailable: boolean;
    confirmedAt: string;
    nextConfirmDue: string;
    unavailableUntil: string | null;
    notes: string | null;
  } | null;
  quality: {
    score: number;
    rating: string;
    ratingLabel: string;
    previousScore: number | null;
    calculatedAt?: string;
    availablePoints: number;
    components: {
      key: string;
      label: string;
      score: number;
      maxPoints: number;
      checks: { label: string; passed: boolean; points: number; action?: string }[];
    }[];
    actions: ScoreAction[];
  } | null;
  visibility: {
    level: string;
    levelLabel: string;
    percentile: number | null;
    band: string | null;
    rank: number | null;
    totalCompeting: number;
    calculatedAt?: string;
    eligible: boolean;
    eligibilityReasons: string[];
    reasons: { impact: string; component: string; description: string }[];
    components: { key: string; label: string; value: number; weight: number }[];
    improvements: ScoreAction[];
  } | null;
  performance: {
    allTime: ListingPerformance;
    last30Days: ListingPerformance;
    daily: { date: string; impressions: number; views: number; enquiries: number }[];
  };
  /** Null when the user may not see enquiries. */
  leads: InsightLead[] | null;
  history: ListingHistoryEvent[];
};
