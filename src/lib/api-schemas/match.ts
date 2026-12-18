import { z } from "zod/v4";

import { ItemSummary } from "./item";

// A listing that fits one of the signed-in person's own listings, both ways round.
export const MatchSummary = ItemSummary.extend({
  // The signed-in person's listing it matches: the newest one when several fit.
  myItemId: z.uuid(),
  myItemName: z.string(),
  myItemImageUrl: z.string().nullable(),
});

// What matching reads from a listing: what it is, and what its owner wants for it.
export interface MatchSide {
  name: string;
  description: string | null;
  category: string | null;
  condition: string | null;
  price_range_min: number | null;
  price_range_max: number | null;
  looking_for_categories: string[] | null;
  looking_for_conditions: string[] | null;
  looking_for_description: string | null;
  looking_for_price_ranges: string[] | null;
}

// "$100-$300", "0-50" and "$500+" as numbers; null for anything else.
export function wantedPriceRange(range: string): { min: number; max: number } | null {
  const text = range.replace(/[$,\s]/g, "");
  const open = /^(\d+(?:\.\d+)?)\+$/.exec(text);
  if (open) return { min: Number(open[1]), max: Number.POSITIVE_INFINITY };
  const closed = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(text);
  return closed ? { min: Number(closed[1]), max: Number(closed[2]) } : null;
}

const words = (text: string | null) =>
  (text ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2);

/**
 * Whether `offered` is something the owner of `wanted` asked for. Each thing the owner chose (categories,
 * conditions, price ranges, words describing it) must fit; what they left open fits anything.
 */
export function fitsWishes(offered: MatchSide, wanted: MatchSide): boolean {
  const categories = wanted.looking_for_categories ?? [];
  if (categories.length > 0 && !(offered.category && categories.includes(offered.category))) return false;
  const conditions = wanted.looking_for_conditions ?? [];
  if (conditions.length > 0 && !(offered.condition && conditions.includes(offered.condition))) return false;
  const keywords = words(wanted.looking_for_description);
  if (keywords.length > 0) {
    const text = `${offered.name} ${offered.description ?? ""}`.toLowerCase();
    if (!keywords.some((word) => text.includes(word))) return false;
  }
  const ranges = wanted.looking_for_price_ranges ?? [];
  if (ranges.length > 0) {
    if (offered.price_range_min === null) return false;
    const min = offered.price_range_min;
    const max = offered.price_range_max ?? min;
    const overlaps = ranges.some((range) => {
      const parsed = wantedPriceRange(range);
      return parsed !== null && max >= parsed.min && min <= parsed.max;
    });
    if (!overlaps) return false;
  }
  return true;
}

// A match goes both ways: each listing is something the other's owner asked for.
export const isMatch = (mine: MatchSide, theirs: MatchSide): boolean => fitsWishes(theirs, mine) && fitsWishes(mine, theirs);

// A listing in Browse: when it fits one of the signed-in person's own listings both ways, it names that listing.
export const BrowseItem = ItemSummary.extend({
  myItemId: z.uuid().nullable(),
  myItemName: z.string().nullable(),
  myItemImageUrl: z.string().nullable(),
});

/** The person's own listing a listing matches: the first that fits both ways, or none. */
export function matchingOwnItem<Own extends MatchSide>(myItems: Own[], theirs: MatchSide): Own | null {
  return myItems.find((own) => isMatch(own, theirs)) ?? null;
}
