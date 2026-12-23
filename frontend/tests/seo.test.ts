import assert from "node:assert/strict";
import { describe, it } from "node:test";
import robots from "../src/app/robots";
import seoAr from "../src/i18n/locales/ar/seo.json";
import seoEn from "../src/i18n/locales/en/seo.json";
import { buildMetadata, PUBLIC_PATHS, pageMetadata, pageUrl, privateMetadata } from "../src/lib/seo";
import { listingData } from "../src/lib/structuredData";
import type { Listing } from "../src/types/listing";

const SITE = "https://site.example.test";

const listing = {
  id: "abc",
  type: "CAR",
  title: "Ferrari SF90",
  description: "Delivery mileage.",
  price: 1_950_000,
  currency: "AED",
  media: { photos: ["https://files.example.test/1.jpg"] },
} as unknown as Listing;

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
    assert.deepEqual(alternates?.languages, { en: `${SITE}/about`, ar: `${SITE}/ar/about` });
  });

  it("keep descriptions short", () => {
    const { description } = buildMetadata({ locale: "en", path: "/x", title: "X", description: "word ".repeat(100) });
    assert.ok(description && description.length <= 160);
  });

  it("keep private pages out of search results", () => {
    assert.deepEqual(privateMetadata("Panel").robots, { index: false, follow: false });
    assert.ok(JSON.stringify(robots().rules).includes("/admin"));
  });
});

describe("structured data of a listing", () => {
  it("carries the price only when it is shown", () => {
    const { offers } = listingData(listing, "en") as { offers: { price: number } };
    assert.equal(offers.price, 1_950_000);
    assert.equal("offers" in listingData({ ...listing, price: 0 }, "en"), false);
  });
});
