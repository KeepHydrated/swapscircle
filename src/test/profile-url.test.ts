import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { pickProfileHandle, profileIdInLink } from "@/lib/profile-url";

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

describe("in-app links to a person", () => {
  it("finds the ID in the old long address and in a short address that still carries it", () => {
    expect(profileIdInLink(`/other-person-profile?userId=${ID}`)).toBe(ID);
    expect(profileIdInLink(`/u/${ID}`)).toBe(ID);
  });
  it("leaves sample profiles, usernames and other pages alone", () => {
    expect(profileIdInLink("/other-person-profile?userId=sample-user-1")).toBeNull();
    expect(profileIdInLink("/other-person-profile")).toBeNull();
    expect(profileIdInLink("/u/nadia")).toBeNull();
    expect(profileIdInLink(`/messages?userId=${ID}`)).toBeNull();
  });
});
