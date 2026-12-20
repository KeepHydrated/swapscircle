import type { ListUserFollowersOutput } from "@/lib/api.gen";

type Person = ListUserFollowersOutput["people"][number];

const person = (n: number, name: string, rating: number | null, reviewCount: number, tradesCompleted: number): Person => ({
  userId: `sample-friend-${n}`,
  name,
  avatarUrl: null,
  following: false,
  rating,
  reviewCount,
  tradesCompleted,
});

/** Made-up people that fill out the followers and following panels in the preview only; the installed app never shows them. */
export const SAMPLE_PEOPLE: Person[] = [
  person(1, "Maya R", 4.8, 12, 15),
  person(2, "Jordan P", 4.5, 4, 6),
  person(3, "Sofia L", 5, 1, 1),
  person(4, "Devon K", null, 0, 0),
];

export const isSamplePerson = (id: string) => id.startsWith("sample-friend-");
