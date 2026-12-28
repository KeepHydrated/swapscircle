import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import {
  chosenSubcategories,
  ITEM_CONDITIONS,
  itemPhotos,
  matchesSubcategories,
  PRICE_RANGES,
  priceRangeFilter,
  toItemSummary,
} from "@/lib/api-schemas/item";
import { BrowseItem, matchingOwnItem } from "@/lib/api-schemas/match";
import { withoutHidden } from "@/lib/api-schemas/settings";
import { followingIdsOf } from "@/lib/follows.server";
import { likeCounts, likedItemIds } from "@/lib/liked-items.server";
import { ownMatchableItems } from "@/lib/own-matchable-items.server";

const PAGE_SIZE = 30;
// A sub-category lives inside a listing's tags, so those matches are picked out here, from at most this many rows.
const SUBCATEGORY_SCAN = 1000;
// The newest listings looked through for matches, and the most matches that lead the first page.
const MATCH_SCAN = 1000;
const MAX_MATCHES = 50;
export const Route = createFileRoute("/api/public/items")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listItems",
        summary: "Published listings, newest first, optionally narrowed by search text, category, condition, value or the people the caller follows.",
        public: true,
        input: z.object({
          search: z.string().trim().max(80).optional(),
          category: z.string().trim().max(80).optional(),
          categories: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
          // Sub-categories chosen within a category; a category with none chosen is not narrowed.
          subcategories: z.record(z.string().trim().min(1).max(80), z.array(z.string().trim().min(1).max(80)).max(30)).optional(),
          conditions: z.array(z.enum(ITEM_CONDITIONS)).max(5).optional(),
          priceRanges: z.array(z.enum(PRICE_RANGES)).max(5).optional(),
          // Only listings from the signed-in person's friends; nobody's when signed out.
          friendsOnly: z.boolean().optional(),
          // Only listings from people the signed-in person follows; nobody's when signed out.
          followingOnly: z.boolean().optional(),
          offset: z.number().int().min(0).max(5000).optional(),
          // Signed in: the listings that match one of yours lead the first page, and the rest follow without them.
          matchesFirst: z.boolean().optional(),
        }),
        output: z.object({ items: z.array(BrowseItem), nextOffset: z.number().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const offset = input.offset ?? 0;
          // Friends became following: an older build's "friends only" now means the people the caller follows.
          let friendIds: string[] | null = null;
          if (input.followingOnly || input.friendsOnly) {
            if (!userId) return { items: [], nextOffset: null };
            friendIds = await followingIdsOf(supabase, userId);
            if (friendIds.length === 0) return { items: [], nextOffset: null };
          }
          const COLUMNS =
            "id, name, description, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, looking_for_conditions, looking_for_description, looking_for_price_ranges, tags, user_id, is_available";
          const subcategories = chosenSubcategories(input.subcategories);
          const narrowed = Object.keys(subcategories).length > 0;
          // Commas, parentheses and wildcards have meaning in a filter, so they are taken out of the text.
          const search = input.search?.replace(/[%_,()\\]/g, " ").trim();
          // Every filter the person chose, on a query that still needs its range or limit.
          const filtered = () => {
            let q = supabase
              .from("items")
              .select(COLUMNS)
              .eq("status", "published")
              .eq("is_hidden", false)
              .order("created_at", { ascending: false })
              .order("id", { ascending: true });
            // Without a chosen category, sub-categories alone still name the categories they belong to.
            if (narrowed && !input.categories?.length) q = q.in("category", Object.keys(subcategories));
            if (input.category) q = q.eq("category", input.category);
            if (input.categories?.length) q = q.in("category", input.categories);
            if (input.conditions?.length) q = q.in("condition", input.conditions);
            if (input.priceRanges?.length) q = q.or(priceRangeFilter(input.priceRanges));
            if (friendIds) q = q.in("user_id", friendIds);
            // Browse is for finding other people's listings; your own live on your profile.
            if (userId) q = q.neq("user_id", userId);
            if (search) q = q.ilike("name", `%${search}%`);
            return q;
          };
          const own = userId ? await ownMatchableItems(supabase, userId) : null;
          const fits = (item: { id: string; user_id: string | null; is_available: boolean | null }) =>
            own !== null &&
            item.user_id !== userId &&
            item.is_available !== false &&
            !own.inTrade.has(item.id) &&
            !(item.user_id && own.blockedIds.has(item.user_id));

          // Matches first: found among the newest listings that pass the same filters, by the same rules as the marks below.
          let matchRows: NonNullable<Awaited<ReturnType<typeof filtered>>["data"]> = [];
          if (input.matchesFirst && own && userId && own.myItems.length > 0) {
            const [scan, hiddenForGood] = await Promise.all([
              filtered().limit(MATCH_SCAN),
              supabase.from("rejections").select("item_id").eq("user_id", userId).is("my_item_id", null).limit(1000),
            ]);
            if (scan.error) throw scan.error;
            if (hiddenForGood.error) throw hiddenForGood.error;
            const gone = new Set(hiddenForGood.data.map((row) => row.item_id));
            matchRows = scan.data
              .filter((row) => !gone.has(row.id) && (!narrowed || matchesSubcategories(row, subcategories)))
              .filter((row) => fits(row) && matchingOwnItem(own.myItems, row) !== null)
              .slice(0, MAX_MATCHES);
          }
          const matchIds = matchRows.map((row) => row.id);

          let query = filtered();
          query = narrowed ? query.limit(SUBCATEGORY_SCAN) : query.range(offset, offset + PAGE_SIZE);
          // The matches already lead the list, so the pages after them leave them out.
          if (matchIds.length > 0) query = query.not("id", "in", `(${matchIds.join(",")})`);
          const { data, error } = await query;
          if (error) throw error;
          const rows = narrowed
            ? data.filter((row) => matchesSubcategories(row, subcategories)).slice(offset, offset + PAGE_SIZE + 1)
            : data;
          // Listings the signed-in person hid for good never come back; a page can be a little shorter for it.
          let hiddenIds = new Set<string>();
          if (userId && rows.length > 0) {
            const hidden = await supabase
              .from("rejections")
              .select("item_id")
              .eq("user_id", userId)
              .is("my_item_id", null)
              .in("item_id", rows.map((row) => row.id));
            if (hidden.error) throw hidden.error;
            hiddenIds = new Set(hidden.data.map((row) => row.item_id));
          }
          const page = [...(offset === 0 ? matchRows : []), ...withoutHidden(rows.slice(0, PAGE_SIZE), hiddenIds)];
          const liked = await likedItemIds(supabase, userId, page.map((item) => item.id));
          const counts = await likeCounts(supabase, page.map((item) => item.id));
          // Signed in, a listing that fits one of your own both ways names it.
          return {
            items: page.map((item) => {
              const myItem = own && fits(item) ? matchingOwnItem(own.myItems, item) : null;
              return {
                ...toItemSummary(item, liked.has(item.id), userId, counts.get(item.id)),
                myItemId: myItem?.id ?? null,
                myItemName: myItem?.name ?? null,
                myItemImageUrl: myItem ? (itemPhotos(myItem)[0] ?? null) : null,
              };
            }),
            nextOffset: rows.length > PAGE_SIZE ? offset + PAGE_SIZE : null,
          };
        },
      }),
    ),
  },
});
