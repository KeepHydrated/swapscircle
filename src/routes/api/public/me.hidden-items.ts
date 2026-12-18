import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { HiddenItem, toHiddenItems } from "@/lib/api-schemas/settings";

export const Route = createFileRoute("/api/public/me/hidden-items")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listHiddenItems",
        summary: "The listings the signed-in person hid, newest first.",
        output: z.object({ items: z.array(HiddenItem) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("rejections")
            .select("id, item_id, item:items (name, image_url, image_urls)")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(500);
          if (error) throw error;
          return { items: toHiddenItems(data) };
        },
      }),
    ),
  },
});
