import type { GetItemOutput, ListMyMatchesOutput } from "@/lib/api.gen";

type Match = ListMyMatchesOutput["matches"][number];

const photo = (id: string) => `https://images.unsplash.com/${id}?w=600&q=70&auto=format&fit=crop`;

const sample = (n: number, name: string, category: string, image: string, myItemName: string, myImage: string, likeCount: number): Match => ({
  // Not a real listing's id: a sample opens its own made-up page, and nothing about it is saved or traded.
  id: `sample-${n}`,
  name,
  imageUrl: photo(image),
  category,
  condition: "Good",
  priceMin: null,
  priceMax: null,
  wants: [],
  liked: false,
  mine: false,
  likeCount,
  myItemId: `sample-mine-${n}`,
  myItemName,
  myItemImageUrl: photo(myImage),
});

/** What the Matches page looks like, shown only while the person has no real matches. */
export const SAMPLE_MATCHES: Match[] = [
  sample(1, "Mixing Console", "Electronics", "photo-1598488035139-bdbb2231ce04", "Film Camera", "photo-1452780212940-6f5c0d14d848", 4),
  sample(2, "Smart Door Lock", "Electronics", "photo-1558002038-1055907df827", "Wrist Watch", "photo-1522312346375-d1a52e2b99b3", 2),
  sample(3, "Game Controller", "Electronics", "photo-1486572788966-cfd3df1f5b42", "Film Camera", "photo-1452780212940-6f5c0d14d848", 7),
  sample(4, "Instant Camera", "Electronics", "photo-1526170375885-4d8ecf77b99f", "Wrist Watch", "photo-1522312346375-d1a52e2b99b3", 1),
];

// Made-up people behind the samples; their id is not a real account, so their strip opens nothing.
const OWNERS: Record<string, { name: string; rating: number | null; reviewCount: number; memberSince: number; tradesCompleted: number }> = {
  "sample-1": { name: "Maya R", rating: 4.8, reviewCount: 6, memberSince: 2025, tradesCompleted: 7 },
  "sample-2": { name: "Jordan P", rating: 5, reviewCount: 2, memberSince: 2026, tradesCompleted: 2 },
  "sample-3": { name: "Sofia L", rating: null, reviewCount: 0, memberSince: 2026, tradesCompleted: 0 },
  "sample-4": { name: "Devon K", rating: 4.5, reviewCount: 4, memberSince: 2025, tradesCompleted: 5 },
};

const DETAILS: Record<string, { description: string; subcategory: string; priceMin: number; priceMax: number; wants: string[] }> = {
  "sample-1": { description: "A sample listing: a 16-channel mixing console in working order.", subcategory: "Audio", priceMin: 250, priceMax: 500, wants: ["Electronics"] },
  "sample-2": { description: "A sample listing: a keyless smart lock with its mounting kit.", subcategory: "Wearables", priceMin: 50, priceMax: 100, wants: ["Clothing"] },
  "sample-3": { description: "A sample listing: a wireless game controller, lightly used.", subcategory: "Gaming", priceMin: 0, priceMax: 50, wants: ["Electronics"] },
  "sample-4": { description: "A sample listing: an instant camera that still takes sharp prints.", subcategory: "Cameras", priceMin: 50, priceMax: 100, wants: ["Clothing"] },
};

export const isSampleId = (id: string) => id.startsWith("sample-");

/** A sample match's own page: made up on the phone, never loaded from or saved to SwapsCircle. */
export function sampleDetail(id: string): GetItemOutput | null {
  const match = SAMPLE_MATCHES.find((item) => item.id === id);
  const more = DETAILS[id];
  const person = OWNERS[id];
  if (!match || !more) return null;
  return {
    ...match,
    priceMin: more.priceMin,
    priceMax: more.priceMax,
    wants: more.wants,
    description: more.description,
    imageUrls: match.imageUrl ? [match.imageUrl] : [],
    wantsConditions: [],
    wantsPriceRanges: [],
    wantsDescription: null,
    subcategory: more.subcategory,
    webUrl: "",
    owner: person ? { userId: `sample-owner-${id}`, avatarUrl: null, ...person } : null,
  };
}
