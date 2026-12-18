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
