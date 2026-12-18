import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/item-categories")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listItemCategories",
        summary: "The categories that have published listings, the fullest first.",
        public: true,
        output: z.object({ categories: z.array(z.string()) }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase
            .from("items")
            .select("category")
            .eq("status", "published")
            .eq("is_hidden", false)
            .not("category", "is", null)
            .limit(1000);
          if (error) throw error;
          const counts = new Map<string, number>();
          for (const row of data) {
            if (row.category) counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
          }
          return {
            categories: [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name),
          };
        },
      }),
    ),
  },
});
