import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fmtMinutes, fmtMoney, fmtPercent, humanize } from "../src/lib/utils/format";
import { fmtListingPrice, resolveListingPrice } from "../src/lib/utils/listingPrice";
import { pageNumbers } from "../src/lib/utils/pageNumbers";
import { isPlayableVideoLink, toVideoEmbed } from "../src/lib/utils/videoEmbed";
import type { ListingPricing } from "../src/types/listingRecord";

const pricing = (values: Partial<ListingPricing>) =>
  ({ currency: "AED", priceOnRequest: false, ...values }) as ListingPricing;

describe("prices", () => {
  it("show the active price and its period", () => {
    assert.equal(fmtListingPrice(pricing({ salePrice: 1_200_000 })), "AED 1,200,000");
    assert.deepEqual(resolveListingPrice({ annualRent: 90_000 }), { amount: 90_000, suffix: " / yr" });
  });
  it("stay hidden when on request", () => {
    assert.equal(fmtListingPrice(pricing({ salePrice: 5, priceOnRequest: true })), "Price on Request");
    assert.equal(fmtMoney(5, "AED", true), "On request");
  });
});

describe("numbers and labels", () => {
  it("read naturally", () => {
    assert.equal(fmtPercent(0.5), "50%");
    assert.equal(fmtPercent(0.125), "12.5%");
    assert.equal(fmtMinutes(95), "1 h 35 min");
    assert.equal(fmtMinutes(null), "—");
    assert.equal(humanize("PENDING_REVIEW"), "Pending Review");
  });
});

describe("video links", () => {
  it("become playable", () => {
    const youtube = "https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&start=90";
    assert.equal(toVideoEmbed("https://youtu.be/dQw4w9WgXcQ?t=1m30s")?.embedUrl, youtube);
    assert.equal(
      toVideoEmbed("https://vimeo.com/123456/abcdef")?.embedUrl,
      "https://player.vimeo.com/video/123456?h=abcdef",
    );
  });
  it("are refused when nothing can play them", () => {
    assert.equal(isPlayableVideoLink("https://example.test/page"), false);
    assert.equal(isPlayableVideoLink("javascript:alert(1)"), false);
    assert.equal(isPlayableVideoLink(""), true);
    assert.equal(isPlayableVideoLink("https://example.test/tour.mp4"), true);
  });
});

describe("page numbers", () => {
  it("are all shown when there are few", () => {
    assert.deepEqual(pageNumbers(1, 1), [1]);
    assert.deepEqual(pageNumbers(1, 4), [1, 2, 3, 4]);
  });
  it("leave a gap only where more than one page is skipped", () => {
    assert.deepEqual(pageNumbers(1, 9), [1, 2, null, 9]);
    assert.deepEqual(pageNumbers(5, 9), [1, null, 4, 5, 6, null, 9]);
    assert.deepEqual(pageNumbers(4, 9), [1, 2, 3, 4, 5, null, 9]);
  });
});
