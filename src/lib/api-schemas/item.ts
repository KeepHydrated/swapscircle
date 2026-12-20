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
  // Whether the signed-in person owns it: their own listings carry no heart.
  mine: z.boolean(),
  // How many people liked it, shown beside the heart, zero included.
  likeCount: z.number(),
});

// A listing's own page.
// Who listed an item, as the strip under a listing shows them.
export const ItemOwner = z.object({
  userId: z.uuid(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  // The average of their reviews, or null when nobody has reviewed them.
  rating: z.number().nullable(),
  reviewCount: z.number(),
  memberSince: z.number().nullable(),
  tradesCompleted: z.number(),
});

export const ItemDetail = ItemSummary.extend({
  description: z.string().nullable(),
  imageUrls: z.array(z.string()),
  wantsConditions: z.array(z.string()),
  wantsPriceRanges: z.array(z.string()),
  wantsDescription: z.string().nullable(),
  // The listing's own sub-category, when it was posted with one.
  subcategory: z.string().nullable(),
  webUrl: z.string(),
  // The signed-in person's own listing this one matches both ways, or null when it is no match.
  myItemId: z.uuid().nullable(),
  myItemName: z.string().nullable(),
  myItemImageUrl: z.string().nullable(),
  // Null when the listing has no owner on record or the caller is signed out; a signed-in caller sees an owner without saved profile details under a stand-in name.
  owner: ItemOwner.nullable(),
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
  user_id?: string | null;
}

// Older listings keep their photo only in the single field.
export function itemPhotos(row: Pick<ItemRow, "image_url" | "image_urls">): string[] {
  const photos = (row.image_urls ?? []).filter((url) => url.length > 0);
  if (photos.length > 0) return photos;
  return row.image_url ? [row.image_url] : [];
}

// Nobody can like their own listing.
export function isOwnItem(ownerId: string | null | undefined, viewerId: string | null | undefined): boolean {
  return Boolean(ownerId && viewerId && ownerId === viewerId);
}

export function toItemSummary(
  row: ItemRow,
  liked = false,
  viewerId: string | null = null,
  likeCount = 0,
): z.input<typeof ItemSummary> {
  const mine = isOwnItem(row.user_id, viewerId);
  return {
    id: row.id,
    name: row.name,
    imageUrl: itemPhotos(row)[0] ?? null,
    category: row.category,
    condition: row.condition,
    priceMin: row.price_range_min,
    priceMax: row.price_range_max,
    wants: row.looking_for_categories ?? [],
    liked: liked && !mine,
    mine,
    // A like saved a moment ago may not be in the total yet: the person's own like always counts.
    likeCount: Math.max(likeCount, liked && !mine ? 1 : 0),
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

// The sub-categories of each category, the same lists as the website's search filters.
export const ITEM_SUBCATEGORIES: Record<string, readonly string[]> = {
  Electronics: ["Phones", "Laptops", "Tablets", "Cameras", "Audio", "Gaming", "Wearables"],
  "Home & Garden": ["Furniture", "Decor", "Kitchen", "Bedding", "Garden Tools", "Outdoor"],
  "Sports & Outdoors": ["Exercise", "Camping", "Cycling", "Water Sports", "Winter Sports"],
  Clothing: ["Men", "Women", "Kids", "Shoes", "Accessories", "Jewelry"],
  Business: ["Office Supplies", "Equipment", "Software", "Services"],
  Entertainment: ["Movies", "Music", "Games", "Books", "Toys"],
  Collectibles: ["Art", "Antiques", "Cards", "Coins", "Memorabilia"],
  "Books & Media": ["Books", "Magazines", "CDs", "DVDs", "Vinyl"],
  "Tools & Equipment": ["Power Tools", "Hand Tools", "Machinery", "Safety Equipment"],
  Food: ["Fresh Produce", "Packaged Goods", "Beverages", "Snacks", "Specialty"],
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

// The categories a listing can be posted in, the same list as the website's posting form.
export const POSTING_CATEGORIES = [
  "Electronics",
  "Home & Garden",
  "Sports & Outdoors",
  "Clothing",
  "Business",
  "Entertainment",
  "Collectibles",
  "Books & Media",
  "Tools & Equipment",
  "Food",
] as const;
export const MAX_ITEM_PHOTOS = 6;

// The sub-categories a listing can be posted in or ask for, the same lists as the website's posting form.
export const POSTING_SUBCATEGORIES: Record<string, readonly string[]> = {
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
const SubcategoryChoices = z.record(z.string().trim().min(1).max(80), z.array(z.string().trim().min(1).max(80)).max(30));

// The tags the website saves for a listing: its own sub-category first, then every wanted sub-category.
export function itemTags(form: {
  category: string;
  subcategory?: string | undefined;
  wantsCategories: string[];
  wantsSubcategories?: Record<string, string[]> | undefined;
}): string[] {
  const own = form.subcategory && POSTING_SUBCATEGORIES[form.category]?.includes(form.subcategory) ? [form.subcategory] : [];
  const wanted = form.wantsCategories.flatMap((category) =>
    (POSTING_SUBCATEGORIES[category] ?? []).filter((name) => form.wantsSubcategories?.[category]?.includes(name)),
  );
  return [...own, ...wanted];
}

// Reads saved tags back into the listing's own sub-category and the wanted ones under each wanted category.
export function readItemTags(row: { category: string | null; tags: string[] | null; looking_for_categories: string[] | null }) {
  const tags = row.tags ?? [];
  const first = tags[0];
  const own = first && row.category && POSTING_SUBCATEGORIES[row.category]?.includes(first) ? first : "";
  const rest = own ? tags.slice(1) : tags;
  const wantsSubcategories: Record<string, string[]> = {};
  for (const category of row.looking_for_categories ?? []) {
    const chosen = (POSTING_SUBCATEGORIES[category] ?? []).filter((name) => rest.includes(name));
    if (chosen.length > 0) wantsSubcategories[category] = chosen;
  }
  return { subcategory: own, wantsSubcategories };
}

// What a person fills in to post or change a listing; every part the website's form requires is required here.
export const ItemForm = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(2000),
  category: z.string().trim().min(1).max(80),
  condition: z.enum(ITEM_CONDITIONS),
  priceRange: z.enum(PRICE_RANGES),
  // Photos already uploaded with uploadItemPhoto, the first one shown on cards.
  photoUrls: z.array(z.string().max(600)).min(1).max(MAX_ITEM_PHOTOS),
  wantsCategories: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
  wantsConditions: z.array(z.enum(ITEM_CONDITIONS)).min(1).max(ITEM_CONDITIONS.length),
  wantsPriceRanges: z.array(z.enum(PRICE_RANGES)).min(1).max(PRICE_RANGES.length),
  wantsDescription: z.string().trim().max(1000).optional(),
  // Optional so app versions from before sub-categories keep posting; they leave a listing's tags alone.
  subcategory: z.string().trim().max(80).optional(),
  wantsSubcategories: SubcategoryChoices.optional(),
});

// A person's own listing as the edit form starts from it; older listings may lack some parts.
export const EditableItem = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  category: z.string().nullable(),
  condition: z.string().nullable(),
  priceRange: z.string().nullable(),
  photoUrls: z.array(z.string()),
  wantsCategories: z.array(z.string()),
  wantsConditions: z.array(z.string()),
  wantsPriceRanges: z.array(z.string()),
  wantsDescription: z.string(),
  subcategory: z.string(),
  wantsSubcategories: SubcategoryChoices,
});

export const EDITABLE_ITEM_COLUMNS =
  "id, name, description, image_url, image_urls, category, condition, price_range_min, looking_for_categories, looking_for_conditions, looking_for_price_ranges, looking_for_description, tags";

// The range a listing's starting value falls in.
export function priceRangeOf(priceMin: number | null): PriceRange | null {
  return PRICE_RANGES.find((range) => inPriceRange(priceMin, range)) ?? null;
}

// A wanted range as people read it: always with the dollar sign, however it was stored.
export function priceRangeLabel(stored: string): string {
  return stored.startsWith("$") ? stored : `$${stored}`;
}

// The website stores wanted ranges without the dollar sign ("0-50"); the phone shows them with it.
export function shownPriceRanges(stored: string[] | null): PriceRange[] {
  const wanted = new Set((stored ?? []).map((range) => (range.startsWith("$") ? range : `$${range}`)));
  return PRICE_RANGES.filter((range) => wanted.has(range));
}

// The listing columns a filled-in form saves, the way the website saves them.
export function itemColumns(form: z.output<typeof ItemForm>) {
  const [low, high] = priceBounds[form.priceRange];
  return {
    name: form.name,
    description: form.description,
    category: form.category,
    condition: form.condition,
    price_range_min: low,
    price_range_max: high,
    image_url: form.photoUrls[0] ?? null,
    image_urls: form.photoUrls,
    looking_for_categories: form.wantsCategories,
    looking_for_conditions: form.wantsConditions,
    looking_for_price_ranges: form.wantsPriceRanges.map((range) => range.replace("$", "")),
    looking_for_description: form.wantsDescription ?? "",
    ...(form.subcategory === undefined && form.wantsSubcategories === undefined ? {} : { tags: itemTags(form) }),
  };
}

// A listing may only show photos its owner uploaded, or ones it already had.
export function photosAllowed(urls: string[], ownFolderUrl: string, existing: string[] = []): boolean {
  return urls.every((url) => (url.startsWith(ownFolderUrl) && !url.includes("..")) || existing.includes(url));
}

// A listing may be posted in any posting category, or stay in the one it already had.
export function categoryAllowed(category: string, existing: string | null = null): boolean {
  return (POSTING_CATEGORIES as readonly string[]).includes(category) || category === existing;
}

export function toEditableItem(row: {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  category: string | null;
  condition: string | null;
  price_range_min: number | null;
  looking_for_categories: string[] | null;
  looking_for_conditions: string[] | null;
  looking_for_price_ranges: string[] | null;
  looking_for_description: string | null;
  tags: string[] | null;
}): z.input<typeof EditableItem> {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    category: row.category,
    condition: row.condition,
    priceRange: priceRangeOf(row.price_range_min),
    photoUrls: itemPhotos(row),
    wantsCategories: row.looking_for_categories ?? [],
    wantsConditions: row.looking_for_conditions ?? [],
    wantsPriceRanges: shownPriceRanges(row.looking_for_price_ranges),
    wantsDescription: row.looking_for_description ?? "",
    ...readItemTags(row),
  };
}

// How many unfinished listings a person can keep; the database refuses a sixth too.
export const MAX_ITEM_DRAFTS = 5;

// A listing saved before it is finished: any part may still be empty.
export const ItemDraftForm = z.object({
  name: z.string().trim().max(100),
  description: z.string().trim().max(2000),
  category: z.string().trim().max(80),
  condition: z.enum(ITEM_CONDITIONS).nullable(),
  priceRange: z.enum(PRICE_RANGES).nullable(),
  photoUrls: z.array(z.string().max(600)).max(MAX_ITEM_PHOTOS),
  wantsCategories: z.array(z.string().trim().min(1).max(80)).max(20),
  wantsConditions: z.array(z.enum(ITEM_CONDITIONS)).max(ITEM_CONDITIONS.length),
  wantsPriceRanges: z.array(z.enum(PRICE_RANGES)).max(PRICE_RANGES.length),
  wantsDescription: z.string().trim().max(1000),
  subcategory: z.string().trim().max(80),
  wantsSubcategories: SubcategoryChoices,
});

export const ItemDraft = EditableItem.extend({ savedAt: z.iso.datetime({ offset: true }).nullable() });

export const ITEM_DRAFT_COLUMNS = `${EDITABLE_ITEM_COLUMNS}, updated_at`;

// Whether a person with this many drafts can save one more.
export function canSaveAnotherDraft(saved: number): boolean {
  return saved < MAX_ITEM_DRAFTS;
}

// The listing columns a draft saves; empty parts stay empty rather than being made up.
export function draftColumns(form: z.output<typeof ItemDraftForm>) {
  const [low, high] = form.priceRange ? priceBounds[form.priceRange] : [null, null];
  return {
    name: form.name,
    description: form.description,
    category: form.category || null,
    condition: form.condition,
    price_range_min: low,
    price_range_max: high,
    image_url: form.photoUrls[0] ?? null,
    image_urls: form.photoUrls,
    looking_for_categories: form.wantsCategories,
    looking_for_conditions: form.wantsConditions,
    looking_for_price_ranges: form.wantsPriceRanges.map((range) => range.replace("$", "")),
    looking_for_description: form.wantsDescription,
    tags: itemTags(form),
  };
}

export function toItemDraft(row: Parameters<typeof toEditableItem>[0] & { updated_at: string | null }): z.input<typeof ItemDraft> {
  return { ...toEditableItem(row), savedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null };
}
