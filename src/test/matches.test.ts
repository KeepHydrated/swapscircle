import { describe, expect, it } from "vitest";

import { fitsWishes, isMatch, matchingOwnItem, wantedPriceRange, type MatchSide } from "@/lib/api-schemas/match";

const side = (over: Partial<MatchSide>): MatchSide => ({
  name: "Thing",
  description: null,
  category: null,
  condition: null,
  price_range_min: null,
  price_range_max: null,
  looking_for_categories: null,
  looking_for_conditions: null,
  looking_for_description: null,
  looking_for_price_ranges: null,
  ...over,
});
const lamp = side({ name: "Lamp", category: "Home & Garden", condition: "Good", price_range_min: 50, price_range_max: 100 });
const guitar = side({ name: "Guitar", category: "Entertainment", condition: "Like New", price_range_min: 100, price_range_max: 250 });

describe("matches", () => {
  it("is a match only when each listing is what the other's owner asked for", () => {
    const mine = { ...lamp, looking_for_categories: ["Entertainment"] };
    expect(isMatch(mine, { ...guitar, looking_for_categories: ["Home & Garden"] })).toBe(true);
    expect(isMatch(mine, { ...guitar, looking_for_categories: ["Electronics"] })).toBe(false);
  });
  it("lets an owner who asked for nothing in particular match anything", () => {
    expect(isMatch(lamp, guitar)).toBe(true);
  });
  it("holds a listing to the wanted condition and price range", () => {
    expect(fitsWishes(guitar, side({ looking_for_conditions: ["New"] }))).toBe(false);
    expect(fitsWishes(guitar, side({ looking_for_price_ranges: ["$100-$300"] }))).toBe(true);
    expect(fitsWishes(guitar, side({ looking_for_price_ranges: ["$0-$50"] }))).toBe(false);
  });
  it("reads price ranges with or without dollar signs", () => {
    expect(wantedPriceRange("$100-$300")).toEqual({ min: 100, max: 300 });
    expect(wantedPriceRange("0-50")).toEqual({ min: 0, max: 50 });
    expect(wantedPriceRange("$500+")).toEqual({ min: 500, max: Number.POSITIVE_INFINITY });
  });
  it("names the first of your listings a Browse listing matches, or none", () => {
    const wantsMusic = { ...lamp, looking_for_categories: ["Entertainment"] };
    const wantsPhones = { ...lamp, name: "Second lamp", looking_for_categories: ["Electronics"] };
    expect(matchingOwnItem([wantsPhones, wantsMusic], guitar)).toBe(wantsMusic);
    expect(matchingOwnItem([wantsPhones], guitar)).toBeNull();
    expect(matchingOwnItem([], guitar)).toBeNull();
  });
});
