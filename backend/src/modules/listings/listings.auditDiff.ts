import { DETAIL_RELATIONS } from "./listings.shared.js";
import type { UpdateListingData } from "./listings.types.js";

type Values = Record<string, unknown>;
type ListingRecord = Values & { photoUrls: string[] };

/** Plain values compared for the audit log (photos as a count plus their order). */
const AUDIT_FIELDS = [
	"title",
	"description",
	"offeringType",
	"assetType",
	"currency",
	"priceOnRequest",
	"negotiable",
	"salePrice",
	"annualRent",
	"monthlyRent",
	"dailyRate",
	"charterRate",
	"country",
	"city",
	"area",
	"address",
	"hideExactLocation",
	"latitude",
	"longitude",
	"operatingBase",
	"videoUrl",
	"vrTourUrl",
	"licenseNumber",
	"internalReferenceCode",
	"primaryName",
	"primaryEmail",
	"primaryPhone",
	"showPrimaryPhone",
] as const;

const plain = (v: unknown): unknown => {
	if (v == null) return null;
	if (v instanceof Date) return v.toISOString();
	if (typeof v === "object" && "toNumber" in (v as object)) return Number(v);
	if (typeof v === "string" && v.length > 300) return `${v.slice(0, 300)}…`;
	return v;
};
const same = (a: unknown, b: unknown) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));
/** The category details of a listing, without the record's own ids. */
export const detailsOf = (listing: Values): Values => {
	for (const relation of Object.values(DETAIL_RELATIONS)) {
		const record = listing[relation] as Values | null | undefined;
		if (record) {
			const { id: _id, listingId: _listingId, ...rest } = record;
			return rest;
		}
	}
	return {};
};

/** Before/after of the fields an edit changed (direct edits). */
export const listingAuditDiff = (before: ListingRecord, after: ListingRecord) => {
	const b: Values = {};
	const a: Values = {};
	for (const f of AUDIT_FIELDS)
		if (!same(before[f], after[f])) {
			b[f] = plain(before[f]);
			a[f] = plain(after[f]);
		}
	const bp: string[] = before.photoUrls;
	const ap: string[] = after.photoUrls;
	if (bp.join() !== ap.join()) {
		b.photos = `${bp.length} photos`;
		a.photos = `${ap.length} photos${bp.length === ap.length ? " (reordered or replaced)" : ""}`;
	}
	const bd = detailsOf(before);
	const ad = detailsOf(after);
	for (const k of new Set([...Object.keys(bd), ...Object.keys(ad)])) {
		if (!same(bd[k], ad[k])) {
			b[`details.${k}`] = plain(bd[k]);
			a[`details.${k}`] = plain(ad[k]);
		}
	}
	return { before: b, after: a };
};

/** Before/after for an edit held for review (the live listing is unchanged yet). */
export const pendingAuditDiff = (before: ListingRecord, data: UpdateListingData, photoKeys?: string[]) => {
	const b: Values = {};
	const a: Values = {};
	const changed = data as Values;
	for (const f of AUDIT_FIELDS) {
		if (changed[f] === undefined) continue;
		if (!same(before[f], changed[f])) {
			b[f] = plain(before[f]);
			a[f] = plain(changed[f]);
		}
	}
	if (photoKeys && before.photoUrls.join() !== photoKeys.join()) {
		b.photos = `${before.photoUrls.length} photos`;
		a.photos = `${photoKeys.length} photos`;
	}
	const bd = detailsOf(before);
	for (const [k, v] of Object.entries(data.details ?? {})) {
		if (!same(bd[k], v)) {
			b[`details.${k}`] = plain(bd[k]);
			a[`details.${k}`] = plain(v);
		}
	}
	return { before: b, after: a };
};
