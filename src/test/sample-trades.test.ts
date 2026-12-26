import { describe, expect, it } from "vitest";

import { SAMPLE_TRADES, nextSampleTrade, type SampleTradeState } from "@/components/messages/sampleTrades";

const sample = (state: SampleTradeState) => SAMPLE_TRADES.find((t) => t.sampleState === state)!;

describe("sample trade buttons", () => {
  it("accepting a request waits on the other person, and taking it back returns to the request", () => {
    const accepted = nextSampleTrade(sample("received"), "accept");
    expect(accepted.sampleState).toBe("you-accepted");
    expect(nextSampleTrade(accepted, "take-back").sampleState).toBe("received");
  });
  it("finalizing after they accepted completes the trade", () => {
    const both = nextSampleTrade(sample("they-accepted"), "accept");
    expect(both.sampleState).toBe("both-accepted");
    expect(nextSampleTrade(both, "finalize").sampleState).toBe("completed-review");
  });
  it("rejecting or cancelling ends the trade and says which in the chat", () => {
    const declined = nextSampleTrade(sample("received"), "reject");
    expect(declined.sampleState).toBe("rejected");
    expect(declined.messages.at(-1)?.message).toContain("declined");
    const cancelled = nextSampleTrade(sample("sent"), "reject");
    expect(cancelled.sampleState).toBe("rejected");
    expect(cancelled.messages.at(-1)?.message).toContain("cancelled");
  });
  it("leaving a sample review closes the review window", () => {
    expect(nextSampleTrade(sample("completed-review"), "review").sampleState).toBe("completed");
    expect(nextSampleTrade(sample("completed"), "review")).toBe(sample("completed"));
  });
  it("cannot take back once both accepted, or change a finished trade", () => {
    expect(nextSampleTrade(sample("both-accepted"), "take-back")).toBe(sample("both-accepted"));
    expect(nextSampleTrade(sample("completed"), "reject")).toBe(sample("completed"));
    expect(nextSampleTrade(sample("rejected"), "accept")).toBe(sample("rejected"));
  });
});
