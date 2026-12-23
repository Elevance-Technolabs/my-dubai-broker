import { z } from "zod";
import { CATEGORY_LABEL_TO_ENUM, CATEGORY_LABELS, type CategoryLabel, type CompanyCategory } from "@/types/enums";
import { fileField } from "./common";

export const assetCategories = CATEGORY_LABELS;
export type AssetCategory = CategoryLabel;

// A company sells in one category, chosen here and fixed after sign-up.
const categoryField = z.enum(assetCategories, "Choose the category you sell in");

export const onboardingStep1Schema = z.object({
  category: categoryField,
});

/** Every document a company can send: the wizard's field, the name the API knows it by and its label. */
const DOCUMENTS = {
  tradeLicense: { apiField: "tradeLicense", label: "Real estate trade license" },
  reraLicense: { apiField: "reraLicense", label: "RERA license" },
  carTradeLicense: { apiField: "carTradeLicense", label: "Car trade license" },
  carDealerLicense: { apiField: "carDealerLicense", label: "Car dealer license" },
  showroomRegistration: { apiField: "showroomRegistration", label: "Showroom registration" },
  marineTradeLicense: { apiField: "marineTradeLicense", label: "Marine trade license" },
  boatDealerCertificate: { apiField: "boatDealerCertificate", label: "Boat dealer certificate" },
  aviationDealerLicense: { apiField: "aviationDealerLicense", label: "Aviation dealer license" },
  aocDocument: { apiField: "aocOperatorDocument", label: "AOC document" },
  collectiblesTradeLicense: { apiField: "collectiblesTradeLicense", label: "Collectibles trade license" },
  consignmentAuthority: { apiField: "consignmentAuthority", label: "Ownership or consignment authority" },
  ownerEmiratesId: { apiField: "emiratesId", label: "Emirates ID" },
  ownerPassport: { apiField: "passport", label: "Passport" },
} as const;
export type DocumentField = keyof typeof DOCUMENTS;
export const DOCUMENT_FIELDS = Object.keys(DOCUMENTS) as DocumentField[];
export const documentApiField = (field: DocumentField): string => DOCUMENTS[field].apiField;

/** The licences each category needs. */
export const CATEGORY_DOCUMENT_FIELDS: Record<AssetCategory, DocumentField[]> = {
  "Real Estate": ["tradeLicense", "reraLicense"],
  Cars: ["carTradeLicense", "carDealerLicense", "showroomRegistration"],
  Yachts: ["marineTradeLicense", "boatDealerCertificate"],
  "Private Aviation": ["aviationDealerLicense", "aocDocument"],
  Collectibles: ["collectiblesTradeLicense", "consignmentAuthority"],
};
/** The owner's identity documents, needed for every category. */
export const OWNER_DOCUMENT_FIELDS: DocumentField[] = ["ownerEmiratesId", "ownerPassport"];

/** All documents a company of this category must send, by their API names. */
export const requiredApiDocuments = (category: CompanyCategory | null): string[] => {
  const label = CATEGORY_LABELS.find((l) => CATEGORY_LABEL_TO_ENUM[l] === category);
  return [...(label ? CATEGORY_DOCUMENT_FIELDS[label] : []), ...OWNER_DOCUMENT_FIELDS].map(documentApiField);
};

// One label per field, used both in the schema messages and by the wizard's
// error toast, so the toast doesn't prefix a second, different name.
const FIELD_LABELS: Record<string, string> = {
  brn: "BRN",
  ...Object.fromEntries(DOCUMENT_FIELDS.map((field) => [field, DOCUMENTS[field].label])),
};
export const ONBOARDING_FIELD_LABELS: Record<string, string> = {
  ...FIELD_LABELS,
  // "documentDetails.tradeLicense.expiryDate" → "Real estate trade license expiry date"
  ...Object.fromEntries(
    DOCUMENT_FIELDS.flatMap((field) =>
      Object.entries({
        documentNumber: "document number",
        issuingAuthority: "issuing authority",
        issueDate: "issue date",
        expiryDate: "expiry date",
      }).map(([key, name]) => [`documentDetails.${field}.${key}`, `${DOCUMENTS[field].label} ${name}`]),
    ),
  ),
  companyName: "Company name",
  contactEmails: "Contact email",
  phoneNumbers: "Contact phone",
  websiteUrl: "Website",
  ownerEmail: "Owner email",
  languagesSpoken: "Languages",
  "socialMediaLinks.instagram": "Instagram link",
  "socialMediaLinks.linkedin": "LinkedIn link",
  "socialMediaLinks.twitter": "Twitter link",
  companyLogo: "Company logo",
  coverImage: "Cover image",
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
      .refine((d) => !d.issueDate || !d.expiryDate || new Date(d.expiryDate) > new Date(d.issueDate), {
        message: "Expiry date must be after the issue date",
        path: ["expiryDate"],
      })
      .refine((d) => !d.expiryDate || new Date(d.expiryDate) > new Date(), {
        message: "This document has already expired",
        path: ["expiryDate"],
      }),
  )
  .optional();

// Checked by the step-2 rules below, by type and size and by category.
const documentFields = Object.fromEntries(DOCUMENT_FIELDS.map((field) => [field, z.unknown().optional()])) as Record<
  DocumentField,
  z.ZodOptional<z.ZodUnknown>
>;

export const onboardingStep2Schema = z
  .object({
    category: categoryField, // decides which documents are required
    ...documentFields,
    brn: z.string().optional(),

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
            message: `${FIELD_LABELS[key]} is required`,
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
      const label = FIELD_LABELS[key];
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
  ...documentFields,
  brn: z.string().optional(),
  documentDetails: documentDetailsSchema,

  // Step 3 specific fields
  companyName: z.string().min(1, "Company name is required"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  address: z.string().min(5, "Address must be at least 5 characters"),
  contactEmails: z.string().email("Contact email must be a valid email address"),
  phoneNumbers: z.string().min(5, "Contact phone must be at least 5 characters"),
  websiteUrl: z.string().url("Website must be a valid URL (including https://)").or(z.literal("")),
  ownerEmail: z.string().email("Owner email must be a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  socialMediaLinks: z.object({
    instagram: z.string().url("Instagram link must be a valid URL (including https://)").or(z.literal("")),
    linkedin: z.string().url("LinkedIn link must be a valid URL (including https://)").or(z.literal("")),
    twitter: z.string().url("Twitter link must be a valid URL (including https://)").or(z.literal("")),
  }),
  languagesSpoken: z.array(z.string()).min(1, "At least one language must be selected"),
  companyLogo: fileField("Company logo"),
  coverImage: fileField("Cover image"),
  listingLogo: fileField("Listing logo", { required: false }),
});

/** A file box: empty, one file, or a list. */
type PickedFile = File | File[] | null;

export type DocumentDetails = {
  documentNumber?: string;
  issuingAuthority?: string;
  issueDate?: string;
  expiryDate?: string;
};

export type OnboardingValues = Record<DocumentField | "companyLogo" | "coverImage" | "listingLogo", PickedFile> & {
  category: AssetCategory | "";
  brn: string;
  documentDetails: Partial<Record<DocumentField, DocumentDetails>>;
  companyName: string;
  description: string;
  address: string;
  contactEmails: string;
  phoneNumbers: string;
  websiteUrl: string;
  languagesSpoken: string[];
  ownerEmail: string;
  password: string;
  socialMediaLinks: { instagram: string; linkedin: string; twitter: string };
};

export const defaultOnboardingValues: OnboardingValues = {
  category: "",
  // Step 2
  ...(Object.fromEntries(DOCUMENT_FIELDS.map((field) => [field, null])) as Record<DocumentField, null>),
  brn: "",
  documentDetails: {},
  // Step 3
  companyName: "",
  description: "",
  address: "",
  contactEmails: "",
  phoneNumbers: "",
  websiteUrl: "",
  languagesSpoken: ["English"],
  ownerEmail: "",
  password: "",
  socialMediaLinks: { instagram: "", linkedin: "", twitter: "" },
  companyLogo: null,
  coverImage: null,
  listingLogo: null,
};
