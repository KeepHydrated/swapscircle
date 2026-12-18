import { expect, test } from "bun:test";

import { valueRange, wantsLine } from "./listing";

test("a value range reads as one figure or a span", () => {
  expect(valueRange(300, 400)).toBe("$300–400");
  expect(valueRange(250, 250)).toBe("$250");
  expect(valueRange(null, 1200)).toBe("$1,200");
  expect(valueRange(null, null)).toBeNull();
});

test("wants shows two categories and counts the rest", () => {
  expect(wantsLine([])).toBeNull();
  expect(wantsLine(["Tools"])).toBe("Tools");
  expect(wantsLine(["Tools", "Books", "Vehicles", "Art"])).toBe("Tools, Books +2");
});
