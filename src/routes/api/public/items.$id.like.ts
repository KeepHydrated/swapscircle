import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { isOwnItem } from "@/lib/api-schemas/item";
import { apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";

const Liked = z.object({ liked: z.boolean() });

export const Route = createFileRoute("/api/public/items/$id/like")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getItemLiked",
        summary: "Whether the signed-in person liked this listing.",
        input: z.object({ id: z.uuid() }),
        output: Liked,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("liked_items")
            .select("id")
            .eq("user_id", userId)
            .eq("item_id", input.id)
            .limit(1);
          if (error) throw error;
          return { liked: data.length > 0 };
        },
      }),
      apiPut({
        name: "setItemLiked",
        summary: "Likes or unlikes a listing for the signed-in person.",
        input: z.object({ id: z.uuid(), liked: z.boolean() }),
        output: Liked,
        handler: async ({ input, supabase, userId }) => {
          const existing = await supabase
            .from("liked_items")
            .select("id")
            .eq("user_id", userId)
            .eq("item_id", input.id)
            .limit(1);
          if (existing.error) throw existing.error;
          if (input.liked && existing.data.length === 0) {
            const item = await supabase.from("items").select("user_id").eq("id", input.id).maybeSingle();
            if (item.error) throw item.error;
            if (isOwnItem(item.data?.user_id, userId)) throw apiError(403, "You can't like your own listing");
            const { error } = await supabase.from("liked_items").insert({ user_id: userId, item_id: input.id });
            if (error) throw error;
          }
          if (!input.liked && existing.data.length > 0) {
            const { error } = await supabase.from("liked_items").delete().eq("user_id", userId).eq("item_id", input.id);
            if (error) throw error;
          }
          return { liked: input.liked };
        },
      }),
    ),
  },
});
