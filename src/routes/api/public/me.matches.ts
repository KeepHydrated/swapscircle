import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { itemPhotos, toItemSummary } from "@/lib/api-schemas/item";
import { isMatch, MatchSummary } from "@/lib/api-schemas/match";
import { tradeItemIds } from "@/lib/api-schemas/trade";
import { likeCounts, likedItemIds } from "@/lib/liked-items.server";

const COLUMNS =
  "id, user_id, name, description, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, looking_for_conditions, looking_for_description, looking_for_price_ranges";
// The newest listings matching looks through, and the most matches one answer carries.
const SCAN = 1000;
const MAX_MATCHES = 50;

export const Route = createFileRoute("/api/public/me/matches")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyMatches",
        summary: "Other people's listings that fit one of the signed-in person's listings both ways, newest first.",
        output: z.object({ matches: z.array(MatchSummary), hasListings: z.boolean() }),
        handler: async ({ supabase, userId }) => {
          const [mine, others, hidden, blocked, trades] = await Promise.all([
            supabase
              .from("items")
              .select(COLUMNS)
              .eq("user_id", userId)
              .eq("status", "published")
              .order("created_at", { ascending: false })
              .limit(200),
            supabase
              .from("items")
              .select(COLUMNS)
              .neq("user_id", userId)
              .eq("status", "published")
              .eq("is_hidden", false)
              .eq("is_available", true)
              .order("created_at", { ascending: false })
              .limit(SCAN),
            supabase.from("rejections").select("item_id").eq("user_id", userId).limit(1000),
            supabase
              .from("blocked_users")
              .select("blocker_id, blocked_id")
              .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`)
              .limit(1000),
            supabase
              .from("trade_conversations")
              .select("requester_item_id, owner_item_id, requester_item_ids, owner_item_ids")
              .in("status", ["pending", "accepted", "in_progress"])
              .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
              .limit(500),
          ]);
          if (mine.error) throw mine.error;
          if (others.error) throw others.error;
          if (hidden.error) throw hidden.error;
          if (blocked.error) throw blocked.error;
          if (trades.error) throw trades.error;

          // Listings hidden for good, people blocked either way, and items tied up in a trade stay out.
          const hiddenIds = new Set(hidden.data.map((row) => row.item_id));
          const blockedIds = new Set(blocked.data.flatMap((row) => [row.blocker_id, row.blocked_id]));
          const inTrade = new Set(
            trades.data.flatMap((row) => [
              ...tradeItemIds(row.requester_item_ids, row.requester_item_id),
              ...tradeItemIds(row.owner_item_ids, row.owner_item_id),
            ]),
          );
          const myItems = mine.data.filter((item) => !inTrade.has(item.id));
          const found = others.data
            .filter((item) => !hiddenIds.has(item.id) && !blockedIds.has(item.user_id) && !inTrade.has(item.id))
            .flatMap((item) => {
              const myItem = myItems.find((own) => isMatch(own, item));
              return myItem ? [{ item, myItem }] : [];
            })
            .slice(0, MAX_MATCHES);
          const liked = await likedItemIds(
            supabase,
            userId,
            found.map(({ item }) => item.id),
          );
          const counts = await likeCounts(supabase, found.map(({ item }) => item.id));
          return {
            hasListings: mine.data.length > 0,
            matches: found.map(({ item, myItem }) => ({
              ...toItemSummary(item, liked.has(item.id), userId, counts.get(item.id)),
              myItemId: myItem.id,
              myItemName: myItem.name,
              myItemImageUrl: itemPhotos(myItem)[0] ?? null,
            })),
          };
        },
      }),
    ),
  },
});
