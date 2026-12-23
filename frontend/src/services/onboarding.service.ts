import {
  CATEGORY_DOCUMENT_FIELDS,
  DOCUMENT_FIELDS,
  type DocumentField,
  documentApiField,
  ONBOARDING_FIELD_LABELS,
  type OnboardingValues,
  OWNER_DOCUMENT_FIELDS,
} from "@/lib/schemas/onboardingSchema";
import { CATEGORY_LABEL_TO_ENUM } from "@/types/enums";
import { CompanyService } from "./company.service";
import { UploadService } from "./upload.service";

/** API field → wizard field, for showing the API's errors on the right input. */
export const ONBOARDING_FIELD_MAP: Record<string, string> = {
  name: "companyName",
  contactEmail: "contactEmails",
  contactPhone: "phoneNumbers",
  languages: "languagesSpoken",
  "socialMedia.instagram": "socialMediaLinks.instagram",
  "socialMedia.linkedin": "socialMediaLinks.linkedin",
  "socialMedia.twitter": "socialMediaLinks.twitter",
  ...Object.fromEntries(DOCUMENT_FIELDS.map((field) => [`${documentApiField(field)}UploadId`, field])),
  companyLogoUploadId: "companyLogo",
  coverImageUploadId: "coverImage",
  listingLogoUploadId: "listingLogo",
};

// Logo and cover are shrunk to WebP before upload; licence documents are
// uploaded exactly as chosen so reviewers can read them.
const IMAGE_FIELDS = { companyLogo: "logo", listingLogo: "logo", coverImage: "photo" } as const;
type ImageField = keyof typeof IMAGE_FIELDS;

const uploadOf = async (values: OnboardingValues, field: DocumentField | ImageField) => {
  const picked = values[field];
  const file = Array.isArray(picked) ? picked[0] : picked;
  if (!file) return undefined;
  try {
    const { uploadId } = await UploadService.uploadImage(file, {
      isPublic: true,
      optimize: field in IMAGE_FIELDS ? IMAGE_FIELDS[field as ImageField] : false,
    });
    return uploadId;
  } catch (error) {
    // Stops the whole submission: continuing would register the company
    // without this document.
    const reason = error instanceof Error ? error.message : "please try again";
    throw new Error(`${ONBOARDING_FIELD_LABELS[field] ?? field} upload failed: ${reason}`);
  }
};

const filledIn = (details: object = {}) =>
  Object.fromEntries(Object.entries(details).filter(([, value]) => typeof value === "string" && value.trim()));

/** Uploads the files, then registers the company. Throws when a file cannot be uploaded. */
export async function submitOnboarding(values: OnboardingValues) {
  if (!values.category) throw new Error("Choose the category you sell in");

  const uploads: Record<string, string> = {};
  const documentDetails: Record<string, object> = {};
  // Only the chosen category's licences: files picked for another category
  // before the seller changed their choice are left out.
  for (const field of [...CATEGORY_DOCUMENT_FIELDS[values.category], ...OWNER_DOCUMENT_FIELDS]) {
    const uploadId = await uploadOf(values, field);
    if (!uploadId) continue;
    uploads[`${documentApiField(field)}UploadId`] = uploadId;
    const details = filledIn(values.documentDetails[field]);
    if (Object.keys(details).length) documentDetails[documentApiField(field)] = details;
  }
  for (const field of Object.keys(IMAGE_FIELDS) as ImageField[]) {
    const uploadId = await uploadOf(values, field);
    if (uploadId) uploads[`${field}UploadId`] = uploadId;
  }

  return CompanyService.updateOnboarding({
    category: CATEGORY_LABEL_TO_ENUM[values.category],
    ...uploads,
    documentDetails,
    brn: values.category === "Real Estate" ? values.brn : undefined,
    name: values.companyName,
    description: values.description,
    address: values.address,
    contactEmail: values.contactEmails,
    contactPhone: values.phoneNumbers,
    websiteUrl: values.websiteUrl,
    languages: values.languagesSpoken,
    ownerEmail: values.ownerEmail,
    password: values.password,
    socialMedia: values.socialMediaLinks,
  });
}
