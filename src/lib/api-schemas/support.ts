import { z } from "zod/v4";

export const SUPPORT_MESSAGE_MAX = 2000;

// One message in a person's chat with customer service; `fromSupport` is the SwapsCircle side.
export const SupportMessage = z.object({
  id: z.uuid(),
  text: z.string(),
  // Public addresses of the photos sent with the message; empty for a text-only one.
  imageUrls: z.array(z.string()),
  fromSupport: z.boolean(),
  sentAt: z.iso.datetime({ offset: true }).nullable(),
});

// The greeting the website's support chat opens with, so a chat started in the app reads the same there.
export const SUPPORT_GREETING = "Hi! How can I help you today?";

// The website stores the person's side as "user"; anything else was written by SwapsCircle.
export const isFromSupport = (senderType: string) => senderType !== "user";

export const SUPPORT_PHOTOS_MAX = 3;
