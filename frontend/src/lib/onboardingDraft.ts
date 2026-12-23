import { assetCategories, type OnboardingValues } from "@/lib/schemas/onboardingSchema";

// Autosave — only JSON-safe, non-sensitive fields. File selections (licenses,
// logos, IDs) and the password are never persisted: browsers can't restore a
// real File, and localStorage is the wrong place for a password. A returning
// seller gets every text field back and picks the files again.
const DRAFT_KEY = "mdb_onboarding_draft";
const PERSISTED_FIELDS = [
  "category",
  "brn",
  "companyName",
  "description",
  "address",
  "contactEmails",
  "phoneNumbers",
  "websiteUrl",
  "ownerEmail",
  "languagesSpoken",
  "socialMediaLinks",
  "documentDetails",
] as const satisfies readonly (keyof OnboardingValues)[];

type DraftValues = Partial<Pick<OnboardingValues, (typeof PERSISTED_FIELDS)[number]>>;
type StoredDraft = DraftValues & { __step?: number; categories?: unknown };

/** The saved draft and the step it was left on; null when there is nothing to restore. */
export function loadOnboardingDraft(): { step: number; values: DraftValues } | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const { __step = 1, categories, ...values } = JSON.parse(raw) as StoredDraft;

    // Drafts saved when several categories could be chosen: keep a single
    // choice, otherwise the seller picks their one category again.
    if (Array.isArray(categories) && categories.length === 1) {
      values.category = categories[0] === "Private Jets / Helicopters" ? "Private Aviation" : categories[0];
    }
    // Without a valid category the later steps cannot show their documents.
    if (!assetCategories.some((category) => category === values.category)) {
      delete values.category;
      return Object.keys(values).length ? { step: 1, values } : null;
    }
    return { step: __step, values };
  } catch {
    return null;
  }
}

// Storage may be unavailable (private mode, quota). Autosave is a
// convenience, not a requirement, so both of these fail silently.
export function saveOnboardingDraft(step: number, values: OnboardingValues) {
  const draft = Object.fromEntries(PERSISTED_FIELDS.map((field) => [field, values[field]]));
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ __step: step, ...draft }));
  } catch {}
}

export function clearOnboardingDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {}
}
