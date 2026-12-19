import { describe, expect, it } from "vitest";

import { isSelf, ItemReport, itemReportMessage, UserReport, userReportMessage } from "@/lib/api-schemas/report";
import { withoutHidden } from "@/lib/api-schemas/settings";

const id = "33333333-3333-4333-8333-333333333333";

describe("don't show this item again", () => {
  it("leaves hidden listings out of browsing", () => {
    expect(withoutHidden([{ id: "a" }, { id: "b" }], new Set(["a"]))).toEqual([{ id: "b" }]);
  });

  it("keeps every listing when nothing is hidden", () => {
    expect(withoutHidden([{ id: "a" }], new Set())).toEqual([{ id: "a" }]);
  });
});

describe("reporting an item", () => {
  it("needs both a reason and a description, like the website", () => {
    expect(ItemReport.safeParse({ id, reason: "spam", details: "  " }).success).toBe(false);
    expect(ItemReport.safeParse({ id, reason: "nonsense", details: "Fake" }).success).toBe(false);
    expect(ItemReport.safeParse({ id, reason: "spam", details: "Fake listing" }).success).toBe(true);
  });

  it("reaches the admins as an item report", () => {
    expect(itemReportMessage({ id, name: "Lamp" }, "fraud", " Asks for money ")).toBe(
      `[Item report: "Lamp" (${id})] Fraud/Scam: Asks for money`,
    );
  });
});

describe("reporting and blocking a person", () => {
  it("needs both a reason and a description", () => {
    expect(UserReport.safeParse({ id, reason: "harassment", details: " " }).success).toBe(false);
    expect(UserReport.safeParse({ id, reason: "harassment", details: "Rude messages" }).success).toBe(true);
  });

  it("reaches the admins as a profile report", () => {
    expect(userReportMessage({ id, name: "Itamar" }, "harassment", " Rude messages ")).toBe(
      `[Profile report: "Itamar" (${id})] Harassment: Rude messages`,
    );
  });

  it("never applies to yourself", () => {
    expect(isSelf(id, id)).toBe(true);
    expect(isSelf("44444444-4444-4444-8444-444444444444", id)).toBe(false);
    expect(isSelf(null, id)).toBe(false);
  });
});
