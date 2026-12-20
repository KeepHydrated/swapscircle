import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { likerIdsOf } from "@/lib/likes.server";
import { standingOf } from "@/lib/profile-standing.server";

const owner = "11111111-1111-4111-8111-111111111111";
const visitor = "22222222-2222-4222-8222-222222222222";
const item = "33333333-3333-4333-8333-333333333333";

// A listing owned by `owner`, liked by two people (newest first).
const client = (itemOwner: string | null) =>
  ({
    from: (table: string) =>
      table === "items"
        ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: itemOwner ? { user_id: itemOwner } : null, error: null }) }) }) }
        : { select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [{ user_id: "b" }, { user_id: "a" }, { user_id: "b" }], error: null }) }) }) }) },
  }) as unknown as SupabaseClient<Database>;

describe("who liked a listing", () => {
  it("shows the owner the people who liked it, newest first, each once", async () => {
    expect(await likerIdsOf(client(owner), item, owner)).toEqual(["b", "a"]);
  });
  it("never tells anyone else who liked it", async () => {
    await expect(likerIdsOf(client(owner), item, visitor)).rejects.toMatchObject({ status: 403 });
  });
  it("answers not found for a listing that is gone", async () => {
    await expect(likerIdsOf(client(null), item, owner)).rejects.toMatchObject({ status: 404 });
  });
});

describe("standing in a people list", () => {
  const reviews = [
    { reviewee_id: "a", rating: 5 },
    { reviewee_id: "a", rating: 4 },
    { reviewee_id: "b", rating: 2 },
  ];
  it("averages only the reviews written about that person", () => {
    expect(standingOf("a", reviews)).toEqual({ rating: 4.5, reviewCount: 2 });
  });
  it("has no rating for someone with no reviews", () => {
    expect(standingOf("c", reviews)).toEqual({ rating: null, reviewCount: 0 });
  });
});
