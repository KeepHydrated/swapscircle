import { z } from "zod/v4";

// One trade chat as the phone's Messages list shows it.
export const ConversationSummary = z.object({
  id: z.uuid(),
  otherName: z.string(),
  otherAvatarUrl: z.string().nullable(),
  theirItemName: z.string().nullable(),
  theirItemImageUrl: z.string().nullable(),
  lastMessage: z.string().nullable(),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
  status: z.string().nullable(),
});

export const ChatMessage = z.object({
  id: z.uuid(),
  text: z.string(),
  mine: z.boolean(),
  sentAt: z.iso.datetime({ offset: true }).nullable(),
});

// Database timestamps come in several spellings; the phone gets one.
export function isoOrNull(value: string | null): string | null {
  if (!value) return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time.toISOString();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string | null | undefined): value is string => Boolean(value && UUID.test(value));
