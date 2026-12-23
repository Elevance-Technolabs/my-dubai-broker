import { createPresignedGetUrl, toPublicUrl } from "../../lib/r2.js";

const IMAGE_FIELDS = ["companyLogoUrl", "coverImageUrl", "listingLogoUrl"];

const DOCUMENT_FIELDS = [
	"tradeLicenseUrl",
	"reraLicenseUrl",
	"emiratesIdUrl",
	"passportUrl",
	"showroomRegistrationUrl",
	"carDealerLicenseUrl",
	"marineTradeLicenseUrl",
	"boatDealerCertificateUrl",
	"aviationDealerLicenseUrl",
	"aocOperatorDocumentUrl",
	"carTradeLicenseUrl",
	"collectiblesTradeLicenseUrl",
	"consignmentAuthorityUrl",
];

type StoredDocument = {
	documentType?: string;
	fileUrl?: string | null;
	createdAt: Date | string;
};
type CompanyRecord = Record<string, unknown> & { documents?: StoredDocument[] };

/** A media field holds a storage key, or nothing. */
const keyIn = (company: CompanyRecord, field: string) => {
	const value = company[field];
	return typeof value === "string" && value ? value : undefined;
};

const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

// Flatten CompanyDocument rows to `<camelType>Url` (latest by createdAt wins).
const flattenDocuments = (mapped: CompanyRecord) => {
	if (!Array.isArray(mapped.documents)) return;
	const latest = new Map<string, StoredDocument>();
	for (const doc of mapped.documents) {
		if (!doc?.documentType || !doc.fileUrl) continue;
		const prev = latest.get(doc.documentType);
		if (!prev || new Date(doc.createdAt) > new Date(prev.createdAt)) latest.set(doc.documentType, doc);
	}
	for (const [type, doc] of latest) {
		const field = `${toCamel(type)}Url`;
		if (DOCUMENT_FIELDS.includes(field)) mapped[field] = doc.fileUrl;
	}
};

export const mapCompanyMedia = async <T extends { documents?: StoredDocument[] }>(company: T): Promise<T> => {
	const mapped: CompanyRecord = { ...company };
	flattenDocuments(mapped);

	for (const field of IMAGE_FIELDS) {
		const key = keyIn(mapped, field);
		if (key) mapped[field] = toPublicUrl(key);
	}

	if (Array.isArray(mapped.documents)) {
		mapped.documents = await Promise.all(
			mapped.documents.map(async (doc) => ({
				...doc,
				viewUrl: doc.fileUrl ? await createPresignedGetUrl(doc.fileUrl) : null,
			})),
		);
	}

	await Promise.all(
		DOCUMENT_FIELDS.map(async (field) => {
			const key = keyIn(mapped, field);
			if (key) mapped[field] = await createPresignedGetUrl(key);
		}),
	);

	return mapped as T;
};
