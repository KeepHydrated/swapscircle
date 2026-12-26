import { describe, expect, it } from "vitest";

import { canLeaveReview } from "@/services/reviewService";

describe("leaving a review", () => {
  it("has no time limit: any finished trade you were in and have not reviewed can be reviewed", () => {
    expect(canLeaveReview({ status: "completed", alreadyReviewed: false, isParticipant: true })).toBe(true);
  });
  it("is not offered twice, to outsiders, or before the trade is finished", () => {
    expect(canLeaveReview({ status: "completed", alreadyReviewed: true, isParticipant: true })).toBe(false);
    expect(canLeaveReview({ status: "completed", alreadyReviewed: false, isParticipant: false })).toBe(false);
    expect(canLeaveReview({ status: "pending", alreadyReviewed: false, isParticipant: true })).toBe(false);
  });
});
