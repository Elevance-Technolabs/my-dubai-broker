/**
 * Starting filters from the page link, e.g. /admin/listings?publicationStatus=LIVE
 * (Overview cards and notifications). Only keys the page already has are used.
 */
export function filtersFromUrl<T extends Record<string, string>>(
  params: { get: (key: string) => string | null } | null,
  empty: T,
): T {
  const out = { ...empty };
  if (!params) return out;
  for (const key of Object.keys(empty) as (keyof T & string)[]) {
    const v = params.get(key);
    if (v != null && v.length <= 200) (out as Record<string, string>)[key] = v;
  }
  return out;
}
