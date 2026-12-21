import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { pickProfileHandle } from "@/lib/profile-url";

const ID = "ef492868-1334-439a-b613-8ad81fcb12d3";
const OTHER = "11111111-2222-4333-8444-555555555555";

describe("profile address handle", () => {
  it("uses the username when only this person has it", () => {
    expect(pickProfileHandle(ID, "nadia", [ID])).toBe("nadia");
  });
  it("falls back to the ID when the username is missing or shared", () => {
    expect(pickProfileHandle(ID, null, [])).toBe(ID);
    expect(pickProfileHandle(ID, "nadia", [ID, OTHER])).toBe(ID);
    expect(pickProfileHandle(ID, "nadia", [OTHER])).toBe(ID);
  });
});
