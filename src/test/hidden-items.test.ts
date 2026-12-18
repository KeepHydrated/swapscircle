import { describe, expect, it } from "vitest";

import { toHiddenItems } from "@/lib/api-schemas/settings";

const id = "11111111-1111-4111-8111-111111111111";
const itemId = "22222222-2222-4222-8222-222222222222";

describe("hidden items", () => {
  it("lists a hidden listing with its first photo", () => {
    expect(toHiddenItems([{ id, item_id: itemId, item: { name: "Bike", image_url: "old.jpg", image_urls: ["a.jpg", "b.jpg"] } }])).toEqual([
      { id, itemId, name: "Bike", imageUrl: "a.jpg" },
    ]);
  });

  it("falls back to the single photo when the photo list is empty", () => {
    expect(toHiddenItems([{ id, item_id: itemId, item: { name: "Bike", image_url: "old.jpg", image_urls: [] } }])[0]?.imageUrl).toBe("old.jpg");
  });

  it("leaves out a hidden listing that no longer exists", () => {
    expect(toHiddenItems([{ id, item_id: itemId, item: null }])).toEqual([]);
  });
});
