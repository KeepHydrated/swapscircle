import { describe, expect, it } from "vitest";

import { categoryAllowed, itemColumns, ItemForm, readItemTags, photosAllowed, priceRangeLabel, priceRangeOf, shownPriceRanges } from "@/lib/api-schemas/item";

const mine = "https://x.supabase.co/storage/v1/object/public/item-images/me/";
const form = {
  name: " Bike ",
  description: "Rides well",
  category: "Sports & Outdoors",
  condition: "Good",
  priceRange: "$500+",
  photoUrls: [`${mine}a.jpg`, `${mine}b.jpg`],
  wantsCategories: ["Electronics"],
  wantsConditions: ["New", "Like New"],
  wantsPriceRanges: ["$250-500", "$500+"],
};

describe("posting a listing", () => {
  it("requires a photo, a name, a description and something wanted in return", () => {
    expect(ItemForm.safeParse(form).success).toBe(true);
    expect(ItemForm.safeParse({ ...form, photoUrls: [] }).success).toBe(false);
    expect(ItemForm.safeParse({ ...form, name: "  " }).success).toBe(false);
    expect(ItemForm.safeParse({ ...form, description: "" }).success).toBe(false);
    expect(ItemForm.safeParse({ ...form, wantsCategories: [] }).success).toBe(false);
    expect(ItemForm.safeParse({ ...form, wantsConditions: [] }).success).toBe(false);
    expect(ItemForm.safeParse({ ...form, wantsPriceRanges: [] }).success).toBe(false);
  });

  it("saves the value and wanted ranges the way the website does", () => {
    const columns = itemColumns(ItemForm.parse(form));
    expect(columns).toMatchObject({
      name: "Bike",
      price_range_min: 500,
      price_range_max: null,
      image_url: `${mine}a.jpg`,
      looking_for_price_ranges: ["250-500", "500+"],
    });
    expect(itemColumns(ItemForm.parse({ ...form, priceRange: "$50-100" }))).toMatchObject({ price_range_min: 50, price_range_max: 100 });
  });

  it("reads a saved value and wanted ranges back into the form's choices", () => {
    expect(priceRangeOf(50)).toBe("$50-100");
    expect(priceRangeOf(null)).toBeNull();
    expect(shownPriceRanges(["500+", "$0-50", "odd"])).toEqual(["$0-50", "$500+"]);
  });

  it("shows a wanted price range with the dollar sign however it was stored", () => {
    expect(priceRangeLabel("0-50")).toBe("$0-50");
    expect(priceRangeLabel("$50-100")).toBe("$50-100");
  });

  it("only accepts photos the person uploaded or the listing already had", () => {
    expect(photosAllowed([`${mine}a.jpg`], mine)).toBe(true);
    expect(photosAllowed(["https://elsewhere.com/a.jpg"], mine)).toBe(false);
    expect(photosAllowed([`${mine}../other/a.jpg`], mine)).toBe(false);
    expect(photosAllowed(["https://elsewhere.com/a.jpg"], mine, ["https://elsewhere.com/a.jpg"])).toBe(true);
  });

  it("keeps a listing's old category but offers only the posting categories", () => {
    expect(categoryAllowed("Electronics")).toBe(true);
    expect(categoryAllowed("Fashion")).toBe(false);
    expect(categoryAllowed("Fashion", "Fashion")).toBe(true);
  });

  it("saves the item's sub-category first, then the wanted ones, as the website does", () => {
    const withSubs = { ...form, category: "Electronics", subcategory: "Cameras", wantsSubcategories: { Electronics: ["TVs", "Made up"], Food: ["Snacks"] } };
    // Food is not a wanted category and "Made up" is not a sub-category, so neither is saved.
    expect(itemColumns(ItemForm.parse(withSubs)).tags).toEqual(["Cameras", "TVs"]);
    expect(itemColumns(ItemForm.parse({ ...withSubs, subcategory: "" })).tags).toEqual(["TVs"]);
    // An app version from before sub-categories leaves the saved ones alone.
    expect("tags" in itemColumns(ItemForm.parse(form))).toBe(false);
  });

  it("reads saved sub-categories back into the form", () => {
    expect(readItemTags({ category: "Electronics", tags: ["Cameras", "Cameras", "Snacks"], looking_for_categories: ["Electronics", "Food"] })).toEqual({
      subcategory: "Cameras",
      wantsSubcategories: { Electronics: ["Cameras"], Food: ["Snacks"] },
    });
    expect(readItemTags({ category: "Fashion", tags: null, looking_for_categories: null })).toEqual({ subcategory: "", wantsSubcategories: {} });
  });
});

describe("saving a draft", () => {
  it("lets a person keep up to 5 drafts", async () => {
    const { canSaveAnotherDraft, MAX_ITEM_DRAFTS } = await import("@/lib/api-schemas/item");
    expect(MAX_ITEM_DRAFTS).toBe(5);
    expect(canSaveAnotherDraft(0)).toBe(true);
    expect(canSaveAnotherDraft(4)).toBe(true);
    expect(canSaveAnotherDraft(5)).toBe(false);
    expect(canSaveAnotherDraft(6)).toBe(false);
  });

  it("accepts an unfinished listing and keeps its empty parts empty", async () => {
    const { ItemDraftForm, draftColumns } = await import("@/lib/api-schemas/item");
    const empty = {
      name: "",
      description: "",
      category: "",
      condition: null,
      priceRange: null,
      photoUrls: [],
      wantsCategories: [],
      wantsConditions: [],
      wantsPriceRanges: [],
      wantsDescription: "",
      subcategory: "",
      wantsSubcategories: {},
    };
    expect(ItemDraftForm.safeParse(empty).success).toBe(true);
    expect(draftColumns(ItemDraftForm.parse(empty))).toMatchObject({ category: null, price_range_min: null, image_url: null, image_urls: [] });
    expect(ItemDraftForm.safeParse({ ...empty, photoUrls: Array(7).fill("x") }).success).toBe(false);
  });
});
