import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { likeCounts, likedItemIds } from "@/lib/liked-items.server";
import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { ItemDetail, itemPhotos, readItemTags, toItemSummary } from "@/lib/api-schemas/item";

export const Route = createFileRoute("/api/public/items/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getItem",
        summary: "One published listing with its photos and what its owner wants in return.",
        public: true,
        input: z.object({ id: z.uuid() }),
        output: ItemDetail,
        handler: async ({ input, supabase, request, userId }) => {
          const { data, error } = await supabase
            .from("items")
            .select(
              "id, name, description, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, looking_for_conditions, looking_for_price_ranges, looking_for_description, tags, user_id",
            )
            .eq("id", input.id)
            .eq("status", "published")
            .eq("is_hidden", false)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Item not found");
          const site = process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin;
          const counts = await likeCounts(supabase, [data.id]);
          return {
            ...toItemSummary(data, (await likedItemIds(supabase, userId, [data.id])).has(data.id), userId, counts.get(data.id)),
            description: data.description,
            imageUrls: itemPhotos(data),
            wantsConditions: data.looking_for_conditions ?? [],
            wantsPriceRanges: data.looking_for_price_ranges ?? [],
            wantsDescription: data.looking_for_description,
            subcategory: readItemTags(data).subcategory || null,
            webUrl: `${site.replace(/\/$/, "")}/item/${data.id}`,
          };
        },
      }),
    ),
  },
});
