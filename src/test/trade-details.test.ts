import { describe, expect, it } from "vitest";

import { tradeItemIds } from "@/lib/api-schemas/trade";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("items shown in a trade's details", () => {
  it("lists every item a side put in, each once, including the older single item", () => {
    expect(tradeItemIds([A, B], A)).toEqual([A, B]);
    expect(tradeItemIds(null, B)).toEqual([B]);
  });
  it("leaves out sample items, which are not real listings", () => {
    expect(tradeItemIds(["sample-1", null], null)).toEqual([]);
  });
});
