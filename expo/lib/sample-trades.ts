import type { ListMyCompletedTradesOutput } from "@/lib/api.gen";

type Trade = ListMyCompletedTradesOutput["trades"][number];
type Item = Trade["myItems"][number];
type Review = NonNullable<Trade["myReview"]>;

const photo = (id: string) => `https://images.unsplash.com/${id}?w=300&q=70&auto=format&fit=crop`;
let next = 0;
const item = (name: string, image: string): Item => ({ id: `sample-trade-item-${++next}`, name, imageUrl: photo(image) });
const review = (rating: number, comment: string): Review => ({ rating, comment });

const camera = () => item("Film Camera", "photo-1452780212940-6f5c0d14d848");
const watch = () => item("Wrist Watch", "photo-1522312346375-d1a52e2b99b3");
const mixer = () => item("Mixing Console", "photo-1598488035139-bdbb2231ce04");
const lock = () => item("Smart Door Lock", "photo-1558002038-1055907df827");
const controller = () => item("Game Controller", "photo-1486572788966-cfd3df1f5b42");
const instant = () => item("Instant Camera", "photo-1526170375885-4d8ecf77b99f");

const sample = (n: number, otherName: string, completedAt: string, theirItems: Item[], myItems: Item[], theirReview: Review | null, myReview: Review | null): Trade => ({
  // Not a real trade's id: nothing about a sample is saved, and it has no chat or profile behind it.
  id: `sample-trade-${n}`,
  otherUserId: `sample-user-${n}`,
  otherName,
  otherAvatarUrl: null,
  completedAt,
  theirItems,
  myItems,
  theirReview,
  myReview,
});

/** Made-up finished trades that fill out the trade history in the preview only; the installed app never shows them. */
export const SAMPLE_TRADES: Trade[] = [
  sample(1, "Maya R", "2026-11-28T17:00:00.000Z", [mixer()], [camera(), watch()], review(5, "Smooth trade, exactly as described."), review(5, "Lovely to trade with.")),
  sample(2, "Jordan P", "2026-10-09T15:30:00.000Z", [lock(), controller()], [watch()], review(4, "Quick replies and easy meetup."), null),
  sample(3, "Sofia L", "2026-08-21T20:15:00.000Z", [instant()], [camera()], null, review(4, "Camera works great, thank you.")),
  sample(4, "Devon K", "2026-06-02T13:45:00.000Z", [controller(), instant(), lock()], [mixer(), camera()], null, null),
];

export const isSampleTrade = (id: string) => id.startsWith("sample-trade-");
