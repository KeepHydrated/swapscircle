import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { itemPhotos } from "@/lib/api-schemas/item";
import { TradeItem } from "@/lib/api-schemas/trade";

// How many of one person's listings the trade page offers to choose from.
const OWNER_ITEMS_LIMIT = 100;

export const Route = createFileRoute("/api/public/items/$id/owner-items")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listOwnerItems",
        summary: "A listing and its owner's other visible listings, the listing itself first, for choosing what to trade for.",
        input: z.object({ id: z.uuid() }),
        // Value and condition are additions: app builds from before them read only the id, name and photo.
        output: z.object({
          items: z.array(
            TradeItem.extend({ condition: z.string().nullable(), priceMin: z.number().nullable(), priceMax: z.number().nullable() }),
          ),
        }),
        handler: async ({ input, supabase }) => {
          const target = await supabase
            .from("items")
            .select("id, user_id")
            .eq("id", input.id)
            .eq("status", "published")
            .eq("is_hidden", false)
            .maybeSingle();
          if (target.error) throw target.error;
          if (!target.data) throw apiError(404, "Item not found");
          const listed = await supabase
            .from("items")
            .select("id, name, image_url, image_urls, condition, price_range_min, price_range_max")
            .eq("user_id", target.data.user_id)
            .eq("status", "published")
            .eq("is_hidden", false)
            .order("created_at", { ascending: false })
            .limit(OWNER_ITEMS_LIMIT);
          if (listed.error) throw listed.error;
          const items = listed.data.map((item) => ({
            id: item.id,
            name: item.name,
            imageUrl: itemPhotos(item)[0] ?? null,
            condition: item.condition,
            priceMin: item.price_range_min,
            priceMax: item.price_range_max,
          }));
          // The listing the trade started from comes first.
          return { items: [...items.filter((item) => item.id === input.id), ...items.filter((item) => item.id !== input.id)] };
        },
      }),
    ),
  },
});
