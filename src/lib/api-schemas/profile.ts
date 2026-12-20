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

// A person in a followers or following list, with whether the caller follows them; null for the caller's own row.
export const FollowPerson = Friend.extend({
  following: z.boolean().nullable(),
  // Their standing, as on their profile: average rating (null with no reviews), reviews and finished trades.
  rating: z.number().nullable(),
  reviewCount: z.number(),
  tradesCompleted: z.number(),
});

// What a list row offers the caller: Follow, Following, or nothing on their own row.
export function followStateIn(me: string, other: string, followed: ReadonlySet<string>): boolean | null {
  return me === other ? null : followed.has(other);
}

// The other person in each accepted friendship, each once; a friendship counts whichever of the two asked.
export function friendIds(
  rows: readonly { requester_id: string | null; recipient_id: string | null }[],
  userId: string,
): string[] {
  const ids = rows.map((row) => (row.requester_id === userId ? row.recipient_id : row.requester_id));
  return [...new Set(ids.filter((id): id is string => Boolean(id) && id !== userId))];
}

// Where the signed-in person stands with someone else: no tie, a request they sent that waits for an answer,
// a request that person sent them, or friends.
export const Friendship = z.enum(["none", "requested", "incoming", "friends"]);
export type Friendship = z.infer<typeof Friendship>;

type FriendRequestRow = { requester_id: string | null; recipient_id: string | null; status: string | null };

// The friendship the rows between two people amount to. A declined request counts as no tie, so either may ask again.
export function friendshipFrom(rows: readonly FriendRequestRow[], me: string): Friendship {
  if (rows.some((row) => row.status === "accepted")) return "friends";
  const waiting = rows.filter((row) => row.status === "pending");
  if (waiting.some((row) => row.recipient_id === me)) return "incoming";
  if (waiting.some((row) => row.requester_id === me)) return "requested";
  return "none";
}

// Whether a friend request may be sent: never to yourself, never across a block, and only when there is no tie yet.
export function canRequestFriend(me: string, other: string, friendship: Friendship, blocked: boolean): boolean {
  return me !== other && !blocked && friendship === "none";
}

// Following replaces friend requests: anyone may follow anyone else at once, except themselves or across a block.
export function canFollow(me: string, other: string, blocked: boolean): boolean {
  return me !== other && !blocked;
}
