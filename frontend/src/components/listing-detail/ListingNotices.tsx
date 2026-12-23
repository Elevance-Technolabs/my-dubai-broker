import { fmtDateTime } from "@/lib/utils/format";
import type { ListingRecord } from "@/types/listingRecord";

const LONGEST_VALUE = 80;
const shorten = (text: string) => (text.length > LONGEST_VALUE ? `${text.slice(0, LONGEST_VALUE)}…` : text);

/** What the company should know first: the listing is deleted, or its changes wait for review. */
export function ListingNotices({ listing }: { listing: ListingRecord }) {
  const isDeleted = listing.publicationStatus === "DELETED";
  return (
    <>
      {isDeleted && (
        <div className="mb-8 border-l-2 border-rose-500 bg-rose-50/60 px-6 py-5">
          <p className="text-[10px] uppercase tracking-widest text-rose-600 mb-1">Deleted listing</p>
          <p className="text-sm text-luxury-black">
            Deleted{listing.deleted?.at ? ` on ${fmtDateTime(listing.deleted.at)}` : ""}
            {listing.deleted?.byName ? ` by ${listing.deleted.byName}` : ""}. It is no longer on the website. Its
            details, history, leads and statistics are kept here for your records.
          </p>
        </div>
      )}

      {!isDeleted && listing.pendingChanges && (
        <div className="mb-8 border-l-2 border-luxury-gold bg-luxury-gold/5 px-6 py-5">
          <p className="text-[10px] uppercase tracking-widest text-luxury-gold mb-1">Changes waiting for review</p>
          <p className="text-sm text-luxury-black">
            You edited this listing on {fmtDateTime(listing.pendingChanges.at)}. The version below is what visitors see
            until the platform team approves your changes.
          </p>
          {listing.pendingChanges.changes.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm">
              {listing.pendingChanges.changes.map((c) => (
                <li key={c.field} className="text-gray-600">
                  <span className="text-luxury-black">{c.label}:</span>{" "}
                  <span className="line-through text-gray-400 break-words">{shorten(c.from)}</span>
                  {" → "}
                  <span className="break-words">{shorten(c.to)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
