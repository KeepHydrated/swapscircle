import { describe, expect, it } from "vitest";

import { friendIds } from "@/lib/api-schemas/profile";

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
