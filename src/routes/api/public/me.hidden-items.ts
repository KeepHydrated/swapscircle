import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { isOwnItem } from "@/lib/api-schemas/item";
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
      apiPost({
        name: "hideItem",
        summary: "Hides a listing from the signed-in person for good, until they unhide it in Settings.",
        input: z.object({ itemId: z.uuid() }),
        // `id` is what un-hiding it takes.
        output: z.object({ id: z.uuid(), itemId: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const item = await supabase.from("items").select("id, user_id").eq("id", input.itemId).maybeSingle();
          if (item.error) throw item.error;
          if (!item.data) throw apiError(404, "Item not found");
          if (isOwnItem(item.data.user_id, userId)) throw apiError(403, "You can't hide your own listing");
          // Hidden everywhere, as the website's "Don't show this item again" does; hiding twice keeps one row.
          const existing = await supabase
            .from("rejections")
            .select("id")
            .eq("user_id", userId)
            .eq("item_id", input.itemId)
            .is("my_item_id", null)
            .limit(1);
          if (existing.error) throw existing.error;
          const already = existing.data[0];
          if (already) return { id: already.id, itemId: input.itemId };
          const { data, error } = await supabase
            .from("rejections")
            .insert({ user_id: userId, item_id: input.itemId, my_item_id: null })
            .select("id")
            .single();
          if (error) throw error;
          return { id: data.id, itemId: input.itemId };
        },
      }),
    ),
  },
});
