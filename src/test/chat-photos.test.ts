import { describe, expect, it } from "vitest";

import { jpegBytes, photoOnlyText } from "@/lib/api-schemas/trade";

describe("chat photos", () => {
  it("accepts a JPEG and rejects anything else", () => {
    expect(jpegBytes("/9j/4AAQ")?.length).toBe(6);
    expect(jpegBytes("aGVsbG8=")).toBeNull();
    expect(jpegBytes("%%not base64%%")).toBeNull();
  });

  it("stores the website's text for a photo-only message", () => {
    expect(photoOnlyText(1)).toBe("Sent 1 image");
    expect(photoOnlyText(2)).toBe("Sent 2 images");
  });
});
