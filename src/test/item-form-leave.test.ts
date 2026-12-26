import { describe, expect, it } from "vitest";

import { draftOffered, hasUnsavedChanges, itemFormSnapshot } from "@/lib/item-form-leave";

describe("leaving the item form", () => {
  it("asks before leaving only after something changed", () => {
    const saved = itemFormSnapshot({ title: "Lamp" }, ["a.jpg"], 0);
    expect(hasUnsavedChanges(saved, itemFormSnapshot({ title: "Lamp" }, ["a.jpg"], 0))).toBe(false);
    expect(hasUnsavedChanges(saved, itemFormSnapshot({ title: "Lamp 2" }, ["a.jpg"], 0))).toBe(true);
    expect(hasUnsavedChanges(saved, itemFormSnapshot({ title: "Lamp" }, [], 0))).toBe(true);
    expect(hasUnsavedChanges(saved, itemFormSnapshot({ title: "Lamp" }, ["a.jpg"], 1))).toBe(true);
    expect(hasUnsavedChanges(null, saved)).toBe(false);
  });
  it("offers a draft for a new item or an existing draft, never for a posted listing", () => {
    expect(draftOffered(false, null)).toBe(true);
    expect(draftOffered(true, "draft")).toBe(true);
    expect(draftOffered(true, "published")).toBe(false);
  });
});
