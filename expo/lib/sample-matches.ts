import type { ListMyMatchesOutput } from "@/lib/api.gen";

type Match = ListMyMatchesOutput["matches"][number];

const photo = (id: string) => `https://images.unsplash.com/${id}?w=600&q=70&auto=format&fit=crop`;

const sample = (n: number, name: string, category: string, image: string, myItemName: string, myImage: string, likeCount: number): Match => ({
  // Not a real listing's id: a sample never opens, gets liked or gets traded.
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
