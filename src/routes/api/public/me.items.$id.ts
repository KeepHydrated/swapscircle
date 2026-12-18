import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";
import {
  categoryAllowed,
  EDITABLE_ITEM_COLUMNS,
  EditableItem,
  itemColumns,
  ItemForm,
  itemPhotos,
  photosAllowed,
  toEditableItem,
} from "@/lib/api-schemas/item";

export const Route = createFileRoute("/api/public/me/items/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyItem",
        summary: "One of the signed-in person's own published listings, as the edit form starts from it.",
        input: z.object({ id: z.uuid() }),
        output: EditableItem,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("items")
            .select(EDITABLE_ITEM_COLUMNS)
            .eq("id", input.id)
            .eq("user_id", userId)
            .eq("status", "published")
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Item not found");
          return toEditableItem(data);
        },
      }),
      apiPut({
        name: "updateMyItem",
        summary: "Saves changes to one of the signed-in person's own published listings.",
        input: ItemForm.extend({ id: z.uuid() }),
        output: EditableItem,
        handler: async ({ input, supabase, userId }) => {
          const { id, ...form } = input;
          const current = await supabase
            .from("items")
            .select("category, image_url, image_urls")
            .eq("id", id)
            .eq("user_id", userId)
            .eq("status", "published")
            .maybeSingle();
          if (current.error) throw current.error;
          if (!current.data) throw apiError(404, "Item not found");
          if (!categoryAllowed(form.category, current.data.category)) throw apiError(400, "Choose one of the listed categories");
          const ownFolder = supabase.storage.from("item-images").getPublicUrl(`${userId}/`).data.publicUrl;
          if (!photosAllowed(form.photoUrls, ownFolder, itemPhotos(current.data))) throw apiError(400, "Add the photos again");
          // A removed listing stays removed: only a published one is changed, and its standing is left alone.
          const { data, error } = await supabase
            .from("items")
            .update({ ...itemColumns(form), updated_at: new Date().toISOString() })
            .eq("id", id)
            .eq("user_id", userId)
            .eq("status", "published")
            .select(EDITABLE_ITEM_COLUMNS)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Item not found");
          return toEditableItem(data);
        },
      }),
    ),
  },
});
