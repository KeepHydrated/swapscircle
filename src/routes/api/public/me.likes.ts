import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { isOwnItem, ItemSummary, toItemSummary } from "@/lib/api-schemas/item";
import { likeCounts } from "@/lib/liked-items.server";
import { isUuid } from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/me/likes")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listLikedItems",
        summary: "The listings the signed-in person liked, the newest like first.",
        output: z.object({ items: z.array(ItemSummary) }),
        handler: async ({ supabase, userId }) => {
          const likes = await supabase
            .from("liked_items")
            .select("item_id, created_at")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(200);
          if (likes.error) throw likes.error;
          const ids = [...new Set(likes.data.map((like) => like.item_id).filter(isUuid))];
          if (ids.length === 0) return { items: [] };
          const items = await supabase
            .from("items")
            .select("id, name, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, user_id")
            .in("id", ids)
            .eq("status", "published");
          if (items.error) throw items.error;
          // A like left on your own listing from before the rule is not shown.
          const byId = new Map(items.data.filter((item) => !isOwnItem(item.user_id, userId)).map((item) => [item.id, item]));
          const counts = await likeCounts(supabase, [...byId.keys()]);
          return {
            items: ids.flatMap((id) => (byId.has(id) ? [toItemSummary(byId.get(id)!, true, userId, counts.get(id))] : [])),
          };
        },
      }),
    ),
  },
});
