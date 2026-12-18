import { z } from "zod/v4";

// The reasons the website offers when reporting, with the labels it shows.
export const REPORT_REASONS = {
  inappropriate_content: "Inappropriate Content",
  spam: "Spam",
  harassment: "Harassment",
  fraud: "Fraud/Scam",
  fake_profile: "Fake Profile",
  other: "Other",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

// A report about a listing: like the website, it needs both a reason and a description.
export const ItemReport = z.object({
  id: z.uuid(),
  reason: z.enum(Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]]),
  details: z.string().trim().min(1).max(500),
});

// The text admins read: the website's item-report prefix, then the reason and the description.
export const itemReportMessage = (item: { id: string; name: string }, reason: ReportReason, details: string) =>
  `[Item report: "${item.name}" (${item.id})] ${REPORT_REASONS[reason]}: ${details.trim()}`;
