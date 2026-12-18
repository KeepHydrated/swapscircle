import { z } from "zod/v4";

// A listing as the phone app shows it in a grid.
export const ItemSummary = z.object({
  id: z.uuid(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  category: z.string().nullable(),
  condition: z.string().nullable(),
  priceMin: z.number().nullable(),
  priceMax: z.number().nullable(),
  wants: z.array(z.string()),
  // Whether the signed-in person liked it; false for everyone else.
  liked: z.boolean(),
});

// A listing's own page.
export const ItemDetail = ItemSummary.extend({
  description: z.string().nullable(),
  imageUrls: z.array(z.string()),
  wantsConditions: z.array(z.string()),
  wantsPriceRanges: z.array(z.string()),
  wantsDescription: z.string().nullable(),
  webUrl: z.string(),
});

export interface ItemRow {
  id: string;
  name: string;
  image_url: string | null;
  image_urls: string[] | null;
  category: string | null;
  condition: string | null;
  price_range_min: number | null;
  price_range_max: number | null;
  looking_for_categories: string[] | null;
}

// Older listings keep their photo only in the single field.
export function itemPhotos(row: Pick<ItemRow, "image_url" | "image_urls">): string[] {
  const photos = (row.image_urls ?? []).filter((url) => url.length > 0);
  if (photos.length > 0) return photos;
  return row.image_url ? [row.image_url] : [];
}

export function toItemSummary(row: ItemRow, liked = false): z.input<typeof ItemSummary> {
  return {
    id: row.id,
    name: row.name,
    imageUrl: itemPhotos(row)[0] ?? null,
    category: row.category,
    condition: row.condition,
    priceMin: row.price_range_min,
    priceMax: row.price_range_max,
    wants: row.looking_for_categories ?? [],
    liked,
  };
}

// The filters Browse offers, the same choices as the website's search.
export const ITEM_CONDITIONS = ["New", "Like New", "Good", "Fair", "Poor"] as const;
export const PRICE_RANGES = ["$0-50", "$50-100", "$100-250", "$250-500", "$500+"] as const;
export type PriceRange = (typeof PRICE_RANGES)[number];

const priceBounds: Record<PriceRange, [number, number | null]> = {
  "$0-50": [0, 50],
  "$50-100": [50, 100],
  "$100-250": [100, 250],
  "$250-500": [250, 500],
  "$500+": [500, null],
};

// Whether a listing's starting value falls in a range; a range's top belongs to the next range up.
export function inPriceRange(priceMin: number | null, range: PriceRange): boolean {
  if (priceMin === null) return false;
  const [low, high] = priceBounds[range];
  return priceMin >= low && (high === null || priceMin < high);
}

// The same rule as inPriceRange, written as a database filter over several ranges.
export function priceRangeFilter(ranges: readonly PriceRange[]): string {
  return ranges
    .map((range) => {
      const [low, high] = priceBounds[range];
      return high === null ? `price_range_min.gte.${low}` : `and(price_range_min.gte.${low},price_range_min.lt.${high})`;
    })
    .join(",");
}
