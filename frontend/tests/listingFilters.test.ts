import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATEGORIES } from "../src/data/categories";
import { ASSET_TYPE_OPTIONS } from "../src/data/filterOptions";
import { CATEGORY_FILTERS } from "../src/data/listingFilters";
import {
  clearFields,
  fieldsFor,
  filteredPath,
  filtersToQuery,
  isFieldActive,
  mergeFilters,
  parseFilters,
} from "../src/lib/listingFilters";

const HOMES = { slug: "real-estate" } as const;
const CARS = { slug: "cars" } as const;

describe("filters in the address", () => {
  it("come back the way they were written", () => {
    const filters = {
      search: "sea & sand",
      assetTypes: ["VILLA", "APARTMENT"],
      brands: undefined,
      features: ["pool", "beachfront"],
      minPrice: 1_000_000,
      minBedrooms: 3,
    };
    const query = Object.fromEntries(new URLSearchParams(filtersToQuery(filters)));
    assert.deepEqual(parseFilters(query, HOMES), filters);
  });

  it("ignore what is not a real choice", () => {
    const query = { q: "  ", type: "SUV,x", features: "x", minPrice: "-5", maxPrice: "abc", minBedrooms: "2.5" };
    assert.equal(filtersToQuery(parseFilters(query, HOMES)), "");
    assert.equal(filtersToQuery(parseFilters({ q: ["a", "b"], minPrice: "1e30" }, HOMES)), "");
    assert.deepEqual(parseFilters({ type: "SUV,VILLA" }, CARS).assetTypes, ["SUV"]);
  });

  it("stay when the page number changes", () => {
    assert.equal(filteredPath("/cars/listings", {}), "/cars/listings");
    assert.equal(filteredPath("/cars/listings", {}, 2), "/cars/listings?page=2");
    assert.equal(filteredPath("/cars/listings", { search: "gt" }, 2), "/cars/listings?q=gt&page=2");
  });
});

describe("filter controls", () => {
  it("clear only their own choice", () => {
    const filters = { search: "villa", features: ["pool", "golf"], minPrice: 1, maxPrice: 2 };
    assert.deepEqual(clearFields(filters, ["amenities"]).features, ["golf"]);
    assert.equal(filtersToQuery(clearFields(filters, ["amenities", "lifestyle", "price"])), "q=villa");
    assert.equal(isFieldActive(filters, "amenities"), true);
    assert.equal(isFieldActive(filters, "beds"), false);
  });

  it("leave out what the page already decides, and cannot undo it", () => {
    const bentley = { filter: { brands: ["Bentley"] } };
    assert.ok(fieldsFor(CARS).includes("brand"));
    assert.ok(!fieldsFor(CARS, bentley).includes("brand"));
    assert.deepEqual(mergeFilters({ brands: ["Ferrari"] }, bentley.filter).brands, ["Bentley"]);
  });

  it("offer only things that exist", () => {
    const known = ASSET_TYPE_OPTIONS.map(({ value }) => value);
    for (const { slug } of CATEGORIES) {
      const { assetTypes, prices, quick, fields } = CATEGORY_FILTERS[slug];
      for (const type of assetTypes) assert.ok(known.includes(type), type);
      for (const field of quick) assert.ok(fields.includes(field), `${slug} ${field}`);
      assert.deepEqual(
        prices,
        [...prices].sort((a, b) => a - b),
      );
    }
  });
});
