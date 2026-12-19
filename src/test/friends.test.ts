import { describe, expect, it } from "vitest";

import { canFollow, canRequestFriend, friendIds, friendshipFrom } from "@/lib/api-schemas/profile";

describe("who counts as a friend", () => {
  it("counts the other person whichever of the two sent the request, each once", () => {
    const rows = [
      { requester_id: "me", recipient_id: "ann" },
      { requester_id: "bob", recipient_id: "me" },
      { requester_id: "ann", recipient_id: "me" },
    ];
    expect(friendIds(rows, "me")).toEqual(["ann", "bob"]);
  });
  it("ignores a request with nobody on the other side", () => {
    expect(friendIds([{ requester_id: "me", recipient_id: null }], "me")).toEqual([]);
  });
});

describe("where two people stand", () => {
  const row = (requester_id: string, recipient_id: string, status: string) => ({ requester_id, recipient_id, status });
  it("is friends once a request between them was accepted, whoever sent it", () => {
    expect(friendshipFrom([row("ann", "me", "accepted")], "me")).toBe("friends");
  });
  it("tells a request I sent from one sent to me", () => {
    expect(friendshipFrom([row("me", "ann", "pending")], "me")).toBe("requested");
    expect(friendshipFrom([row("ann", "me", "pending")], "me")).toBe("incoming");
  });
  it("treats a declined request as no tie, so either may ask again", () => {
    expect(friendshipFrom([row("me", "ann", "rejected")], "me")).toBe("none");
    expect(friendshipFrom([], "me")).toBe("none");
  });
});

describe("who may send a friend request", () => {
  it("allows it only when there is no tie yet", () => {
    expect(canRequestFriend("me", "ann", "none", false)).toBe(true);
    for (const tie of ["requested", "incoming", "friends"] as const) expect(canRequestFriend("me", "ann", tie, false)).toBe(false);
  });
  it("never to yourself and never across a block", () => {
    expect(canRequestFriend("me", "me", "none", false)).toBe(false);
    expect(canRequestFriend("me", "ann", "none", true)).toBe(false);
  });
});

describe("who may follow someone", () => {
  it("allows anyone to follow anyone else at once, with nothing to accept", () => {
    expect(canFollow("me", "ann", false)).toBe(true);
  });
  it("never yourself and never across a block", () => {
    expect(canFollow("me", "me", false)).toBe(false);
    expect(canFollow("me", "ann", true)).toBe(false);
  });
});

describe("following from a followers or following list", () => {
  it("offers Follow or Following for other people and nothing on your own row", async () => {
    const { followStateIn } = await import("@/lib/api-schemas/profile");
    const followed = new Set(["b"]);
    expect(followStateIn("me", "a", followed)).toBe(false);
    expect(followStateIn("me", "b", followed)).toBe(true);
    expect(followStateIn("me", "me", followed)).toBeNull();
  });
});
