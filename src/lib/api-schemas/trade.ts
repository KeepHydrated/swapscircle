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
  // Public addresses of the photos sent with the message; empty for a text-only one.
  imageUrls: z.array(z.string()),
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

// The text the website stores for a message that carries only photos; chat screens show the photos instead.
export const photoOnlyText = (count: number) => `Sent ${count} image${count === 1 ? "" : "s"}`;

// A photo arrives from the phone as base64 JPEG. Returns its bytes, or null when it is not a JPEG.
export function jpegBytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : null;
  } catch {
    return null;
  }
}
