import { z } from "zod";
import { CATEGORY_LABELS, CategoryLabel } from "@/types/enums";
import { fileField } from "./common";

export const assetCategories = CATEGORY_LABELS;
export type AssetCategory = CategoryLabel;

// A company sells in one category, chosen here and fixed after sign-up.
const categoryField = z.enum(assetCategories, "Choose the category you sell in");

export const onboardingStep1Schema = z.object({
  category: categoryField,
});

/** The licences each category needs (wizard file fields). */
export const CATEGORY_DOCUMENT_FIELDS: Record<AssetCategory, string[]> = {
  "Real Estate": ["tradeLicense", "reraLicense"],
  Cars: ["carTradeLicense", "carDealerLicense", "showroomRegistration"],
  Yachts: ["marineTradeLicense", "boatDealerCertificate"],
  "Private Aviation": ["aviationDealerLicense", "aocDocument"],
  Collectibles: ["collectiblesTradeLicense", "consignmentAuthority"],
};
/** The owner's identity documents, needed for every category. */
export const OWNER_DOCUMENT_FIELDS = ["ownerEmiratesId", "ownerPassport"];

// One label per document, used both in the schema messages and by the
// wizard's error toast, so the toast doesn't prefix a second, different name.
export const ONBOARDING_DOCUMENT_LABELS: Record<string, string> = {
  tradeLicense: "Real estate trade license",
  reraLicense: "RERA license",
  brn: "BRN",
  carTradeLicense: "Car trade license",
  carDealerLicense: "Car dealer license",
  showroomRegistration: "Showroom registration",
  marineTradeLicense: "Marine trade license",
  boatDealerCertificate: "Boat dealer certificate",
  aviationDealerLicense: "Aviation dealer license",
  aocDocument: "AOC document",
  collectiblesTradeLicense: "Collectibles trade license",
  consignmentAuthority: "Ownership or consignment authority",
  ownerEmiratesId: "Emirates ID",
  ownerPassport: "Passport",
};

const optionalDate = z
  .string()
  .optional()
  .refine((v) => !v || !Number.isNaN(new Date(v).getTime()), "Enter a valid date");

const documentDetailsSchema = z
  .record(
    z.string(),
    z
      .object({
        documentNumber: z.string().trim().max(100, "Document number must be at most 100 characters").optional(),
        issuingAuthority: z.string().trim().max(150, "Issuing authority must be at most 150 characters").optional(),
        issueDate: optionalDate,
        expiryDate: optionalDate,
      })
      .refine(
        (d) => !d.issueDate || !d.expiryDate || new Date(d.expiryDate) > new Date(d.issueDate),
        { message: "Expiry date must be after the issue date", path: ["expiryDate"] },
      )
      .refine((d) => !d.expiryDate || new Date(d.expiryDate) > new Date(), {
        message: "This document has already expired",
        path: ["expiryDate"],
      }),
  )
  .optional();

export const onboardingStep2Schema = z
  .object({
    category: categoryField, // decides which documents are required

    // Real Estate
    tradeLicense: z.any().optional(),
    reraLicense: z.any().optional(),
    brn: z.string().optional(),

    // Cars
    carTradeLicense: z.any().optional(),
    carDealerLicense: z.any().optional(),
    showroomRegistration: z.any().optional(),

    // Yachts
    marineTradeLicense: z.any().optional(),
    boatDealerCertificate: z.any().optional(),

    // Jets
    aviationDealerLicense: z.any().optional(),
    aocDocument: z.any().optional(),

    // Collectibles
    collectiblesTradeLicense: z.any().optional(),
    consignmentAuthority: z.any().optional(),

    // Common
    ownerEmiratesId: z.any().optional(),
    ownerPassport: z.any().optional(),

    // Optional number / authority / dates for each uploaded document
    documentDetails: documentDetailsSchema,
  })
  .superRefine((data, ctx) => {
    const values = data as Record<string, unknown>;

    const requireDocs = (keys: string[]) => {
      for (const key of keys) {
        if (!values[key]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${ONBOARDING_DOCUMENT_LABELS[key]} is required`,
            path: [key],
          });
        }
      }
    };

    requireDocs(CATEGORY_DOCUMENT_FIELDS[data.category]);
    if (data.category === "Real Estate") requireDocs(["brn"]);
    requireDocs(OWNER_DOCUMENT_FIELDS);

    // Type / size of anything that was picked (same limits as the backend presign).
    for (const key of [...CATEGORY_DOCUMENT_FIELDS[data.category], ...OWNER_DOCUMENT_FIELDS]) {
      const label = ONBOARDING_DOCUMENT_LABELS[key];
      const value = values[key];
      if (!value) continue;
      const res = fileField(label, { allowPdf: true }).safeParse(value);
      if (!res.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: res.error.issues[0].message,
          path: [key],
        });
      }
    }
  });

export const onboardingStep3Schema = z.object({
  // Preserving data from previous steps
  category: categoryField,
  tradeLicense: z.any().optional(),
  reraLicense: z.any().optional(),
  brn: z.string().optional(),
  carTradeLicense: z.any().optional(),
  carDealerLicense: z.any().optional(),
  showroomRegistration: z.any().optional(),
  marineTradeLicense: z.any().optional(),
  boatDealerCertificate: z.any().optional(),
  aviationDealerLicense: z.any().optional(),
  aocDocument: z.any().optional(),
  collectiblesTradeLicense: z.any().optional(),
  consignmentAuthority: z.any().optional(),
  ownerEmiratesId: z.any().optional(),
  ownerPassport: z.any().optional(),
  documentDetails: documentDetailsSchema,

  // Step 3 specific fields
  companyName: z.string().min(1, "Company name is required"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters"),
  address: z.string().min(5, "Address must be at least 5 characters"),
  contactEmails: z
    .string()
    .email("Contact email must be a valid email address"),
  phoneNumbers: z.string().min(5, "Contact phone must be at least 5 characters"),
  websiteUrl: z
    .string()
    .url("Website must be a valid URL (including https://)")
    .or(z.literal("")),
  ownerEmail: z.string().email("Owner email must be a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  socialMediaLinks: z.object({
    instagram: z
      .string()
      .url("Instagram link must be a valid URL (including https://)")
      .or(z.literal("")),
    linkedin: z
      .string()
      .url("LinkedIn link must be a valid URL (including https://)")
      .or(z.literal("")),
    twitter: z
      .string()
      .url("Twitter link must be a valid URL (including https://)")
      .or(z.literal("")),
  }),
  languagesSpoken: z.array(z.string()).min(1, "At least one language must be selected"),
  companyLogo: fileField("Company logo"),
  coverImage: fileField("Cover image"),
  listingLogo: fileField("Listing logo", { required: false }),
});

export type Step1Data = z.infer<typeof onboardingStep1Schema>;
export type Step2Data = z.infer<typeof onboardingStep2Schema>;
export type Step3Data = z.infer<typeof onboardingStep3Schema>;

export const defaultOnboardingValues = {
  category: "" as AssetCategory | "",
  // Step 2
  tradeLicense: null,
  reraLicense: null,
  brn: "",
  carTradeLicense: null,
  carDealerLicense: null,
  showroomRegistration: null,
  marineTradeLicense: null,
  boatDealerCertificate: null,
  aviationDealerLicense: null,
  aocDocument: null,
  collectiblesTradeLicense: null,
  consignmentAuthority: null,
  documentDetails: {},
  ownerEmiratesId: null,
  ownerPassport: null,
  // Step 4
  companyName: "",
  description: "",
  address: "",
  contactEmails: "",
  phoneNumbers: "",
  websiteUrl: "",
  languagesSpoken: ["English"],
  ownerEmail: "",
  password: "",
  socialMediaLinks: {
    instagram: "",
    linkedin: "",
    twitter: "",
  },
  companyLogo: null,
  coverImage: null,
  listingLogo: null,
};
