import { describe, expect, it } from "vitest";
import { singleFlight } from "@/lib/single-flight";

describe("singleFlight", () => {
  it("posts once when the button is clicked eight times quickly", async () => {
    let posts = 0;
    let finish = () => {};
    const submit = singleFlight(async () => {
      posts += 1;
      await new Promise<void>((resolve) => (finish = resolve));
    });
    const clicks = Array.from({ length: 8 }, () => submit());
    finish();
    await Promise.all(clicks);
    expect(posts).toBe(1);
  });

  it("allows another try after the first one ends, even if it failed", async () => {
    let tries = 0;
    const submit = singleFlight(async () => {
      tries += 1;
      if (tries === 1) throw new Error("offline");
    });
    await expect(submit()).rejects.toThrow("offline");
    await submit();
    expect(tries).toBe(2);
  });
});
