import type { ListUserFollowersOutput } from "@/lib/api.gen";

type Person = ListUserFollowersOutput["people"][number];

const person = (n: number, name: string): Person => ({ userId: `sample-friend-${n}`, name, avatarUrl: null, following: false });

/** Made-up people that fill out the followers and following panels in the preview only; the installed app never shows them. */
export const SAMPLE_PEOPLE: Person[] = [person(1, "Maya R"), person(2, "Jordan P"), person(3, "Sofia L"), person(4, "Devon K")];

export const isSamplePerson = (id: string) => id.startsWith("sample-friend-");
