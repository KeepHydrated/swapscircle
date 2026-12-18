import { z } from "zod/v4";

// What a person may change about their profile from the phone; the same rules as the website's profile settings.
export const ProfileEdit = z.object({
  username: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  bio: z.string().trim().max(500).optional(),
  // A US ZIP code, or empty to clear it.
  location: z
    .string()
    .trim()
    .regex(/^(\d{5}(-\d{4})?)?$/)
    .optional(),
  // A base64 JPEG, resized on the phone.
  photo: z.string().min(1).max(950_000).optional(),
});

export const EditableProfile = z.object({
  username: z.string(),
  avatarUrl: z.string().nullable(),
  bio: z.string().nullable(),
  location: z.string().nullable(),
});

// Older profiles stored GPS coordinates as their location; the form shows those as empty, as the website does.
export const zipOrNull = (location: string | null): string | null =>
  location && /^\d{5}(-\d{4})?$/.test(location.trim()) ? location.trim() : null;

// A friend as the phone's Friends list shows them.
export const Friend = z.object({ userId: z.uuid(), name: z.string(), avatarUrl: z.string().nullable() });

// The other person in each accepted friendship, each once; a friendship counts whichever of the two asked.
export function friendIds(
  rows: readonly { requester_id: string | null; recipient_id: string | null }[],
  userId: string,
): string[] {
  const ids = rows.map((row) => (row.requester_id === userId ? row.recipient_id : row.requester_id));
  return [...new Set(ids.filter((id): id is string => Boolean(id) && id !== userId))];
}
