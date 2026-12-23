import type { CompanyCategory } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { DAY_MS } from "../../utils/time.js";

export const UPLOAD_FIELDS = [
	"companyLogo",
	"coverImage",
	"listingLogo",
	"tradeLicense",
	"reraLicense",
	"emiratesId",
	"passport",
	"showroomRegistration",
	"carDealerLicense",
	"marineTradeLicense",
	"boatDealerCertificate",
	"aviationDealerLicense",
	"aocOperatorDocument",
	"carTradeLicense",
	"collectiblesTradeLicense",
	"consignmentAuthority",
] as const;
export type UploadField = (typeof UPLOAD_FIELDS)[number];

/** The upload ids a registration form sends, one per document or image. */
type RegistrationDocuments = Partial<Record<`${UploadField}UploadId`, string>>;

export const IMAGE_UPLOAD_FIELDS: UploadField[] = ["companyLogo", "coverImage", "listingLogo"];

/** The licences each category needs (upload field names). */
const CATEGORY_DOCUMENTS: Record<CompanyCategory, UploadField[]> = {
	REAL_ESTATE: ["tradeLicense", "reraLicense"],
	CARS: ["carTradeLicense", "carDealerLicense", "showroomRegistration"],
	YACHTS: ["marineTradeLicense", "boatDealerCertificate"],
	PRIVATE_AVIATION: ["aviationDealerLicense", "aocOperatorDocument"],
	COLLECTIBLES: ["collectiblesTradeLicense", "consignmentAuthority"],
};
/** The owner's identity documents, needed for every category. */
const OWNER_DOCUMENTS: UploadField[] = ["emiratesId", "passport"];

const DOCUMENT_NAMES: Record<string, string> = {
	tradeLicense: "Trade license",
	reraLicense: "RERA license",
	carTradeLicense: "Car trade license",
	carDealerLicense: "Car dealer license",
	showroomRegistration: "Showroom registration",
	marineTradeLicense: "Marine trade license",
	boatDealerCertificate: "Boat dealer certificate",
	aviationDealerLicense: "Aviation dealer license",
	aocOperatorDocument: "AOC operator document",
	collectiblesTradeLicense: "Collectibles trade license",
	consignmentAuthority: "Ownership or consignment authority",
	emiratesId: "Emirates ID",
	passport: "Passport",
};

/**
 * A company registers for one category: only that category's licences and
 * the owner's ID documents are accepted, and each one must be uploaded now
 * or already be on file (`onFile`, document types, when resubmitting).
 */
export const assertDocumentsFitCategory = (
	category: CompanyCategory,
	data: RegistrationDocuments,
	onFile: Set<string> = new Set(),
) => {
	const allowed = [...CATEGORY_DOCUMENTS[category], ...OWNER_DOCUMENTS];
	const problems: string[] = [];
	for (const field of UPLOAD_FIELDS) {
		if (IMAGE_UPLOAD_FIELDS.includes(field)) continue;
		const uploaded = !!data[`${field}UploadId`];
		if (uploaded && !allowed.includes(field)) {
			problems.push(`${DOCUMENT_NAMES[field]} is not a document for this category.`);
		} else if (allowed.includes(field) && !uploaded && !onFile.has(toSnake(field))) {
			problems.push(`${DOCUMENT_NAMES[field]} is required.`);
		}
	}
	if (problems.length) throw new AppError(problems.join(" "), 400);
};

export const uploadIdsOf = (data: RegistrationDocuments) => [
	...new Set(UPLOAD_FIELDS.map((field) => data[`${field}UploadId`]).filter((id): id is string => !!id)),
];

export const toSnake = (field: string) => field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Document status as of today: an expiry date overrides the stored status. */
export const effectiveDocumentStatus = (doc: { status: string; expiryDate: Date | null }) => {
	if (doc.expiryDate) {
		const left = doc.expiryDate.getTime() - Date.now();
		if (left < 0) return "EXPIRED";
		if (left < 30 * DAY_MS) return "EXPIRING";
	}
	return doc.status;
};
