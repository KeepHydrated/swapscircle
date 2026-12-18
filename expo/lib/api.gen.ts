// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface GetItemInput {
  id: string;
}
export interface GetItemOutput {
  id: string;
  name: string;
  imageUrl: string | null;
  category: string | null;
  condition: string | null;
  priceMin: number | null;
  priceMax: number | null;
  wants: string[];
  description: string | null;
  imageUrls: string[];
  wantsConditions: string[];
  wantsPriceRanges: string[];
  wantsDescription: string | null;
  webUrl: string;
}
/** One published listing with its photos and what its owner wants in return. */
export function getItem(input: GetItemInput): Promise<GetItemOutput> {
  const { id, ...rest } = input;
  return api.get<GetItemOutput>(`/api/public/items/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListItemCategoriesOutput {
  categories: string[];
}
/** The categories that have published listings, the fullest first. */
export function listItemCategories(): Promise<ListItemCategoriesOutput> {
  return api.get<ListItemCategoriesOutput>(`/api/public/item-categories`);
}

export interface ListItemsInput {
  search?: string;
  category?: string;
  offset?: number;
}
export interface ListItemsOutput {
  items: {
    id: string;
    name: string;
    imageUrl: string | null;
    category: string | null;
    condition: string | null;
    priceMin: number | null;
    priceMax: number | null;
    wants: string[];
  }[];
  nextOffset: number | null;
}
/** Published listings, newest first, optionally narrowed by a search text or category. */
export function listItems(input: ListItemsInput = {}): Promise<ListItemsOutput> {
  return api.get<ListItemsOutput>(`/api/public/items` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}
