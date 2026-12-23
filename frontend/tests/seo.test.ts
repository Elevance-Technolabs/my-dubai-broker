import assert from "node:assert/strict";
import { describe, it } from "node:test";
import robots from "../src/app/robots";
import { CATEGORIES, categoryPath, ideaPath } from "../src/data/categories";
import seoAr from "../src/i18n/locales/ar/seo.json";
import seoEn from "../src/i18n/locales/en/seo.json";
import { refFromSlug } from "../src/lib/listingPath";
import { listingsMetadata, pagedPath } from "../src/lib/listingsMetadata";
import { buildMetadata, PUBLIC_PATHS, pageMetadata, pageUrl, privateMetadata } from "../src/lib/seo";
import { listingData } from "../src/lib/structuredData";
import { adaptListing } from "../src/lib/utils/adaptListing";
import { slugify } from "../src/lib/utils/slugify";
import type { ListingRecord } from "../src/types/listingRecord";

const SITE = "https://site.example.test";

const record = {
  id: "abc",
  publicRef: "MDB-CR-00007",
  title: "Ferrari SF90 Stradale, GCC Spec",
  description: "Delivery mileage.",
  category: "CARS",
  assetType: "SPORTS_CAR",
  pricing: { offeringType: "SALE", currency: "AED", priceOnRequest: false, salePrice: 1_950_000 },
  location: { city: "Dubai", area: "Al Quoz" },
  media: { photos: ["https://files.example.test/1.jpg"] },
  company: { name: "Test Motors" },
  details: { make: "Ferrari", model: "SF90", year: 2024 },
} as unknown as ListingRecord;

const listingWith = (changes: Partial<ListingRecord>) => adaptListing({ ...record, ...changes });

describe("page tags", () => {
  it("exist for every public page in both languages", () => {
    assert.deepEqual(Object.keys(seoAr).sort(), Object.keys(seoEn).sort());
    for (const texts of [seoEn, seoAr]) {
      for (const [path, { title, description }] of Object.entries(texts)) {
        assert.ok(title && description, `${path} has a title and a description`);
      }
    }
    const titles = PUBLIC_PATHS.map((path) => seoEn[path].title);
    assert.equal(new Set(titles).size, titles.length, "no two pages share a title");
  });

  it("point each language at its own address", async () => {
    assert.equal(pageUrl("en", "/"), SITE);
    assert.equal(pageUrl("en", "/about"), `${SITE}/about`);
    assert.equal(pageUrl("ar", "/about"), `${SITE}/ar/about`);
    const { alternates } = await pageMetadata("/about")({ params: Promise.resolve({ locale: "ar" }) });
    assert.equal(alternates?.canonical, `${SITE}/ar/about`);
    assert.equal(alternates?.languages, undefined, "no language links while only one language is live");
  });

  it("keep descriptions short", () => {
    const { description } = buildMetadata({ locale: "en", path: "/x", title: "X", description: "word ".repeat(100) });
    assert.ok(description && description.length <= 160);
  });

  it("add the site name once, and only when it fits", () => {
    const titleOf = (title: string) => buildMetadata({ locale: "en", path: "/x", title, description: "X" }).title;
    assert.deepEqual(titleOf("Yachts"), { absolute: "Yachts - My Dubai Broker" });
    assert.deepEqual(titleOf("About My Dubai Broker"), { absolute: "About My Dubai Broker" });
    assert.deepEqual(titleOf("x".repeat(50)), { absolute: "x".repeat(50) });
  });

  it("always carry a share picture", () => {
    const { openGraph } = buildMetadata({ locale: "en", path: "/x", title: "X", description: "X" });
    assert.ok(JSON.stringify(openGraph?.images).includes("/images/share.jpg"));
  });

  it("give each page of a list its own address and hide empty ones", () => {
    const page = (number: number, total: number, filtered = false) =>
      listingsMetadata({
        locale: "en",
        path: "/cars/listings",
        title: "Cars",
        description: "All cars.",
        page: number,
        filtered,
        pagination: { total, page: number, limit: 13, totalPages: Math.ceil(total / 13) },
      });
    assert.equal(page(1, 20).alternates?.canonical, `${SITE}/cars/listings`);
    assert.equal(page(2, 20).alternates?.canonical, `${SITE}/cars/listings?page=2`);
    assert.equal(page(1, 20).robots, undefined);
    assert.deepEqual(page(1, 0).robots, { index: false, follow: true });
    assert.deepEqual(
      page(1, 20, true).robots,
      { index: false, follow: true },
      "a visitor's search is not a page of its own",
    );
    assert.equal(page(1, 20, true).alternates?.canonical, `${SITE}/cars/listings`);
    assert.throws(() => page(3, 20), "a page past the end does not exist");
    assert.equal(pagedPath("/cars", 1), "/cars");
  });

  it("keep private pages out of search results", () => {
    assert.deepEqual(privateMetadata("Panel").robots, { index: false, follow: false });
    assert.ok(JSON.stringify(robots().rules).includes("/admin"));
  });
});

describe("listing addresses", () => {
  it("are readable and end with the reference that finds the listing again", () => {
    const { path } = listingWith({});
    assert.equal(path, "/cars/ferrari/ferrari-sf90-stradale-gcc-spec-mdb-cr-00007");
    assert.equal(refFromSlug(path.split("/")[3]), "mdb-cr-00007");
    assert.equal(refFromSlug("no-reference"), undefined);
  });

  it("use the area for property, and never leave a part empty", () => {
    const home = { category: "REAL_ESTATE", assetType: "VILLA", publicRef: "MDB-RE-00001", details: {} } as const;
    const place = { ...record.location, area: "Frond G, Palm Jumeirah" };
    assert.match(listingWith({ ...home, location: place }).path, /^\/real-estate\/palm-jumeirah\//);
    assert.match(listingWith({ ...home, location: { ...place, area: "Tilal Al Ghaf" } }).path, /\/tilal-al-ghaf\//);
    const bare = listingWith({ ...home, title: "شقة", location: { ...place, area: null } });
    assert.equal(bare.path, "/real-estate/villa/mdb-re-00001");
  });

  it("know the pages above the listing and those that show it", () => {
    const { placeSteps, shownOn } = listingWith({});
    assert.deepEqual(placeSteps, [
      { name: "Cars", path: "/cars" },
      { name: "Ferrari", path: "/cars/ferrari" },
    ]);
    assert.deepEqual(shownOn, ["/cars", "/cars/listings", "/cars/ferrari"]);
    const rented = listingWith({ pricing: { ...record.pricing, offeringType: "SHORT_TERM_RENT" } });
    assert.ok(rented.shownOn.includes("/rentals"));
  });
});

describe("categories", () => {
  it("have unique addresses and texts of their own", () => {
    for (const category of CATEGORIES) {
      assert.ok(PUBLIC_PATHS.includes(categoryPath(category)));
      const slugs = category.collections.map(({ slug }) => slug);
      assert.equal(new Set(slugs).size, slugs.length);
      assert.ok(!slugs.includes("listings"), "that address is the full list");
    }
  });

  it("send a search idea to its own page, or to the fallback", () => {
    assert.equal(ideaPath("real-estate", "Palm Jumeirah Villas", "/real-estate"), "/real-estate/palm-jumeirah");
    assert.equal(ideaPath("real-estate", "Luxury Penthouses", "/real-estate"), "/real-estate/penthouses");
    assert.equal(ideaPath("cars", "Hypercars", "/cars"), "/cars");
  });

  it("make clean slugs, cut at a word", () => {
    assert.equal(slugify("  Côte d'Azur & Co. "), "cote-dazur-co");
    assert.equal(slugify("one two three", 9), "one-two");
  });
});

describe("structured data of a listing", () => {
  const offerOf = (pricing: Partial<ListingRecord["pricing"]>) =>
    listingData(listingWith({ pricing: { ...record.pricing, ...pricing } }), "en").offers as
      | { price: number; priceSpecification?: { unitCode: string } }
      | undefined;

  it("carries the price only when it is shown", () => {
    assert.equal(offerOf({})?.price, 1_950_000);
    assert.equal(offerOf({ priceOnRequest: true }), undefined);
    assert.equal(offerOf({ salePrice: undefined }), undefined);
  });

  it("says when a price is per hour", () => {
    assert.equal(offerOf({ salePrice: undefined, charterRate: 9500 })?.priceSpecification?.unitCode, "HUR");
  });
});
