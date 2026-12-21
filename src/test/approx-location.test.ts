import { describe, expect, it } from "vitest";

import { approxLocationLabel, approxLocationOf } from "@/lib/approx-location";

const request = (headers: Record<string, string>, cf?: Record<string, unknown>) => {
  const req = new Request("https://swapscircle.com/api/approx-location", { headers });
  if (cf) Object.defineProperty(req, "cf", { value: cf });
  return req;
};

describe("approximate member location", () => {
  it("reads the city, region and country the network attached", () => {
    const place = approxLocationOf(request({}, { city: "Austin", regionCode: "TX", region: "Texas", country: "US" }));
    expect(place).toEqual({ city: "Austin", region: "TX", country: "US" });
    expect(approxLocationLabel(place)).toBe("Austin, TX, US");
  });
  it("falls back to the location headers", () => {
    const place = approxLocationOf(request({ "cf-ipcity": "S%C3%A3o%20Paulo", "cf-region-code": "SP", "cf-ipcountry": "BR" }));
    expect(approxLocationLabel(place)).toBe("São Paulo, SP, BR");
  });
  it("knows nothing when the network attached nothing or an unknown country", () => {
    expect(approxLocationOf(request({ "cf-ipcountry": "XX" }))).toEqual({ city: null, region: null, country: null });
    expect(approxLocationLabel(null)).toBe("");
  });
});
