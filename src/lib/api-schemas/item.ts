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

// The sub-categories a person picks from when posting a listing, by category.
export const ITEM_SUBCATEGORIES: Record<string, readonly string[]> = {
  Electronics: ["Cameras", "Computers", "Audio Equipment", "TVs", "Gaming Consoles", "Mobile Devices", "Other Electronics"],
  "Home & Garden": ["Power Tools", "Furniture", "Party Supplies", "Kitchen Appliances", "Gardening Equipment", "Home Decor", "Other Home Items"],
  "Sports & Outdoors": ["Camping Gear", "Bikes", "Winter Sports", "Water Sports", "Fitness Equipment", "Team Sports", "Other Sports Gear"],
  Clothing: ["Formal Wear", "Costumes", "Accessories", "Designer Items", "Special Occasion", "Casual Wear", "Other Clothing"],
  Business: ["Office Equipment", "Event Spaces", "Projectors", "Conference Equipment", "Office Furniture", "Business Services", "Other Business Items"],
  Entertainment: ["Musical Instruments", "Party Equipment", "Board Games", "Video Games", "Movies & Music", "Books", "Other Entertainment Items"],
  Collectibles: ["Trading Cards", "Toys", "Vintage Items", "Memorabilia", "Comics", "Stamps", "Coins", "Vinyl Records", "Antiques", "Other Collectibles"],
  "Books & Media": ["Books", "Movies", "Music", "Magazines", "E-books", "Audiobooks", "Other Media"],
  "Tools & Equipment": ["Power Tools", "Hand Tools", "Construction Equipment", "Workshop Tools", "Measuring Tools", "Safety Equipment", "Other Tools"],
  Food: ["Beverages", "Snacks", "Specialty Foods", "Baking Supplies", "Condiments", "Health Foods", "International Foods", "Other Food Items"],
};

// Only the categories that have sub-categories chosen; an empty choice narrows nothing.
export function chosenSubcategories(chosen: Record<string, string[]> | undefined): Record<string, string[]> {
  return Object.fromEntries(Object.entries(chosen ?? {}).filter(([, list]) => list.length > 0));
}

// A listing keeps its own sub-category as its first tag. A category with nothing chosen lets all of its listings through.
export function matchesSubcategories(
  row: { category: string | null; tags: string[] | null },
  chosen: Record<string, string[]>,
): boolean {
  const wanted = row.category ? chosen[row.category] : undefined;
  if (!wanted || wanted.length === 0) return true;
  const own = row.tags?.[0];
  return own !== undefined && wanted.includes(own);
}
