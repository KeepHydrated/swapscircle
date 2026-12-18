import { describe, expect, it } from "vitest";

import { isOwnItem, toItemSummary } from "@/lib/api-schemas/item";

const me = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const row = {
  id: "33333333-3333-4333-8333-333333333333",
  name: "Kayak",
  image_url: null,
  image_urls: [],
  category: null,
  condition: null,
  price_range_min: null,
  price_range_max: null,
  looking_for_categories: null,
};

describe("liking your own items", () => {
  it("marks a listing as yours only for its owner", () => {
    expect(isOwnItem(me, me)).toBe(true);
    expect(isOwnItem(other, me)).toBe(false);
    expect(isOwnItem(me, null)).toBe(false);
  });

  it("never shows your own listing as liked", () => {
    expect(toItemSummary({ ...row, user_id: me }, true, me)).toMatchObject({ mine: true, liked: false });
  });

  it("keeps likes on other people's listings", () => {
    expect(toItemSummary({ ...row, user_id: other }, true, me)).toMatchObject({ mine: false, liked: true });
  });

  it("carries the number of likes, zero when nobody liked it", () => {
    expect(toItemSummary({ ...row, user_id: other }, false, me, 3).likeCount).toBe(3);
    expect(toItemSummary({ ...row, user_id: other }, false, me).likeCount).toBe(0);
  });

  it("counts your own like even before the total catches up", () => {
    expect(toItemSummary({ ...row, user_id: other }, true, me, 0).likeCount).toBe(1);
  });
});
