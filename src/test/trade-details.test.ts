import { describe, expect, it } from "vitest";

import { canCancelTrade, canRespondToTrade, canTakeBackAcceptance, tradeAcceptance, tradeItemIds } from "@/lib/api-schemas/trade";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("items shown in a trade's details", () => {
  it("lists every item a side put in, each once, including the older single item", () => {
    expect(tradeItemIds([A, B], A)).toEqual([A, B]);
    expect(tradeItemIds(null, B)).toEqual([B]);
  });
  it("leaves out sample items, which are not real listings", () => {
    expect(tradeItemIds(["sample-1", null], null)).toEqual([]);
  });
});

describe("cancelling a trade request", () => {
  const trade = { viewerId: A, requesterId: A, status: "pending" };
  it("lets the person who sent it cancel while it is still waiting", () => {
    expect(canCancelTrade(trade)).toBe(true);
  });
  it("does not let the person who received it cancel", () => {
    expect(canCancelTrade({ ...trade, viewerId: B })).toBe(false);
    expect(canCancelTrade({ ...trade, viewerId: null })).toBe(false);
  });
  it("does not allow cancelling once the trade is finished, declined or already cancelled", () => {
    for (const status of ["completed", "rejected", "accepted", null]) {
      expect(canCancelTrade({ ...trade, status })).toBe(false);
    }
  });
  it("never applies to a support chat", () => {
    expect(canCancelTrade({ ...trade, isSupport: true })).toBe(false);
  });
});

describe("taking back an acceptance", () => {
  const trade = { status: "pending", youAccepted: true, otherAccepted: false };
  it("lets you take back your own acceptance while the other person has not accepted", () => {
    expect(canTakeBackAcceptance(trade)).toBe(true);
    expect(canTakeBackAcceptance({ ...trade, otherAccepted: null })).toBe(true);
  });
  it("is not offered when you have not accepted", () => {
    expect(canTakeBackAcceptance({ ...trade, youAccepted: false })).toBe(false);
  });
  it("is too late once the other person accepted or the trade is finished or declined", () => {
    expect(canTakeBackAcceptance({ ...trade, otherAccepted: true })).toBe(false);
    for (const status of ["completed", "rejected", null]) {
      expect(canTakeBackAcceptance({ ...trade, status })).toBe(false);
    }
  });
});

describe("who has accepted a trade", () => {
  it("shows the sender's acceptance as yours when you sent the request", () => {
    expect(tradeAcceptance({ viewerIsRequester: true, requesterAccepted: true, ownerAccepted: false })).toEqual({
      youAccepted: true,
      otherAccepted: false,
    });
  });
  it("shows the receiver's acceptance as yours when you received the request", () => {
    expect(tradeAcceptance({ viewerIsRequester: false, requesterAccepted: true, ownerAccepted: null })).toEqual({
      youAccepted: false,
      otherAccepted: true,
    });
  });
});

describe("accepting or rejecting a trade", () => {
  const waiting = { status: "pending", youAccepted: false, otherAccepted: false };
  it("lets the person who received the request answer it", () => {
    expect(canRespondToTrade({ ...waiting, viewerIsRequester: false })).toBe(true);
  });
  it("lets the person who sent it answer only once the other person has accepted", () => {
    expect(canRespondToTrade({ ...waiting, viewerIsRequester: true })).toBe(false);
    expect(canRespondToTrade({ ...waiting, viewerIsRequester: true, otherAccepted: true })).toBe(true);
  });
  it("is not offered once you have accepted, or the trade is finished or closed", () => {
    expect(canRespondToTrade({ ...waiting, viewerIsRequester: false, youAccepted: true })).toBe(false);
    for (const status of ["completed", "rejected", null]) {
      expect(canRespondToTrade({ ...waiting, viewerIsRequester: false, status })).toBe(false);
    }
  });
  it("never applies to a support chat", () => {
    expect(canRespondToTrade({ ...waiting, viewerIsRequester: false, isSupport: true })).toBe(false);
  });
});
