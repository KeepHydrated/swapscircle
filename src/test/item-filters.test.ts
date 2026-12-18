import { describe, expect, it } from "vitest";

import { chosenSubcategories, inPriceRange, matchesSubcategories, priceRangeFilter } from "@/lib/api-schemas/item";

describe("Browse price filter", () => {
  it("puts a listing in the range its starting value falls in", () => {
    expect(inPriceRange(0, "$0-50")).toBe(true);
    expect(inPriceRange(80, "$50-100")).toBe(true);
    expect(inPriceRange(80, "$100-250")).toBe(false);
  });

  it("gives a range's top value to the next range up", () => {
    expect(inPriceRange(50, "$0-50")).toBe(false);
    expect(inPriceRange(50, "$50-100")).toBe(true);
    expect(inPriceRange(500, "$250-500")).toBe(false);
    expect(inPriceRange(500, "$500+")).toBe(true);
  });

  it("leaves out a listing with no value", () => {
    expect(inPriceRange(null, "$0-50")).toBe(false);
  });

  it("asks the database for the same ranges", () => {
    expect(priceRangeFilter(["$50-100", "$500+"])).toBe("and(price_range_min.gte.50,price_range_min.lt.100),price_range_min.gte.500");
  });
});

describe("Browse sub-category filter", () => {
  const chosen = { Electronics: ["Cameras"] };

  it("keeps a listing whose own sub-category was chosen", () => {
    expect(matchesSubcategories({ category: "Electronics", tags: ["Cameras", "Bikes"] }, chosen)).toBe(true);
  });

  it("drops a listing in that category with another sub-category, or none", () => {
    expect(matchesSubcategories({ category: "Electronics", tags: ["TVs", "Cameras"] }, chosen)).toBe(false);
    expect(matchesSubcategories({ category: "Electronics", tags: null }, chosen)).toBe(false);
  });

  it("does not narrow a category with nothing chosen", () => {
    expect(matchesSubcategories({ category: "Food", tags: ["Snacks"] }, chosen)).toBe(true);
    expect(chosenSubcategories({ Electronics: ["Cameras"], Food: [] })).toEqual(chosen);
  });
});
