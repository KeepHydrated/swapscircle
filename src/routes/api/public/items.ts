import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ItemSummary, toItemSummary } from "@/lib/api-schemas/item";
import { likedItemIds } from "@/lib/liked-items.server";

const PAGE_SIZE = 30;

export const Route = createFileRoute("/api/public/items")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listItems",
        summary: "Published listings, newest first, optionally narrowed by a search text or category.",
        public: true,
        input: z.object({
          search: z.string().trim().max(80).optional(),
          category: z.string().trim().max(80).optional(),
          offset: z.number().int().min(0).max(5000).optional(),
        }),
        output: z.object({ items: z.array(ItemSummary), nextOffset: z.number().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const offset = input.offset ?? 0;
          let query = supabase
            .from("items")
            .select(
              "id, name, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories",
            )
            .eq("status", "published")
            .eq("is_hidden", false)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(offset, offset + PAGE_SIZE);
          if (input.category) query = query.eq("category", input.category);
          // Commas, parentheses and wildcards have meaning in a filter, so they are taken out of the text.
          const search = input.search?.replace(/[%_,()\\]/g, " ").trim();
          if (search) query = query.ilike("name", `%${search}%`);
          const { data, error } = await query;
          if (error) throw error;
          const page = data.slice(0, PAGE_SIZE);
          const liked = await likedItemIds(supabase, userId, page.map((item) => item.id));
          return {
            items: page.map((item) => toItemSummary(item, liked.has(item.id))),
            nextOffset: data.length > PAGE_SIZE ? offset + PAGE_SIZE : null,
          };
        },
      }),
    ),
  },
});
