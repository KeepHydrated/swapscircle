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
