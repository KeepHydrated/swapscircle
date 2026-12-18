import type { ListMyFriendsOutput } from "@/lib/api.gen";

type Friend = ListMyFriendsOutput["friends"][number];

const friend = (n: number, name: string): Friend => ({ userId: `sample-friend-${n}`, name, avatarUrl: null });

/** Made-up friends that fill out the friends panel in the preview only; the installed app never shows them. */
export const SAMPLE_FRIENDS: Friend[] = [friend(1, "Maya R"), friend(2, "Jordan P"), friend(3, "Sofia L"), friend(4, "Devon K")];

export const isSampleFriend = (id: string) => id.startsWith("sample-friend-");

/** Made-up friend requests for the preview's requests panel; answering one changes nothing outside the panel. */
export const SAMPLE_FRIEND_REQUESTS: Friend[] = [friend(11, "Priya S"), friend(12, "Marcus T"), friend(13, "Elena V")];
