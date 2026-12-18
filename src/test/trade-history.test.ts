import { describe, expect, it } from "vitest";

import { tradeReviews } from "@/lib/api-schemas/trade";

describe("reviews shown with a finished trade", () => {
  const mine = { reviewer_id: "me", rating: 5, comment: "Great trade" };
  const theirs = { reviewer_id: "ann", rating: 4, comment: "Fast" };
  it("tells the signed-in person's review apart from the other person's", () => {
    expect(tradeReviews([theirs, mine], "me")).toEqual({
      myReview: { rating: 5, comment: "Great trade" },
      theirReview: { rating: 4, comment: "Fast" },
    });
  });
  it("shows no review for a side that hasn't written one", () => {
    expect(tradeReviews([theirs], "me")).toEqual({ myReview: null, theirReview: { rating: 4, comment: "Fast" } });
  });
});
