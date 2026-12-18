import { describe, expect, it } from "vitest";

import { ProfileEdit, zipOrNull } from "@/lib/api-schemas/profile";

const ok = (value: unknown) => ProfileEdit.safeParse(value).success;

describe("profile edits from the phone", () => {
  it("takes usernames of 2 to 20 letters, numbers and underscores", () => {
    expect(ok({ username: "nadia_h1" })).toBe(true);
    expect(ok({ username: "n" })).toBe(false);
    expect(ok({ username: "a".repeat(21) })).toBe(false);
    expect(ok({ username: "nadia hibri" })).toBe(false);
  });

  it("limits the bio to 500 characters", () => {
    expect(ok({ bio: "b".repeat(500) })).toBe(true);
    expect(ok({ bio: "b".repeat(501) })).toBe(false);
  });

  it("takes a US ZIP code or an empty location", () => {
    expect(ok({ location: "78701" })).toBe(true);
    expect(ok({ location: "78701-1234" })).toBe(true);
    expect(ok({ location: "" })).toBe(true);
    expect(ok({ location: "Austin" })).toBe(false);
  });

  it("shows stored coordinates as no ZIP code", () => {
    expect(zipOrNull("30.2672, -97.7431")).toBeNull();
    expect(zipOrNull("78701")).toBe("78701");
  });
});
