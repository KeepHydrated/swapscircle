import { describe, expect, it } from "vitest";

import { tradeOfferMessage, tradeOfferProblem } from "@/lib/api-schemas/trade";

const me = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const mine = "33333333-3333-4333-8333-333333333333";
const theirs = "44444444-4444-4444-8444-444444444444";

describe("suggesting a trade", () => {
  it("lets you offer your own items for someone else's listing", () => {
    expect(tradeOfferProblem({ viewerId: me, targetOwnerId: other, offeredIds: [mine], ownedIds: [mine] })).toBeNull();
  });

  it("refuses a trade for your own listing", () => {
    expect(tradeOfferProblem({ viewerId: me, targetOwnerId: me, offeredIds: [mine], ownedIds: [mine] })?.status).toBe(403);
  });

  it("refuses offering an item that isn't yours", () => {
    expect(tradeOfferProblem({ viewerId: me, targetOwnerId: other, offeredIds: [mine, theirs], ownedIds: [mine] })?.status).toBe(400);
  });

  it("refuses a listing that is gone", () => {
    expect(tradeOfferProblem({ viewerId: me, targetOwnerId: null, offeredIds: [mine], ownedIds: [mine] })?.status).toBe(404);
  });

  it("opens the chat with the website's first message", () => {
    expect(tradeOfferMessage(["Kayak"], "Lamp")).toBe(
      "Hi! I'm interested in trading my item (Kayak) for your Lamp. Let me know if you're interested!",
    );
    expect(tradeOfferMessage(["Kayak", "Bike"], "Lamp")).toContain("my items (Kayak, Bike)");
  });
});
