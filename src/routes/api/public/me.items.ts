import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import {
  categoryAllowed,
  EDITABLE_ITEM_COLUMNS,
  EditableItem,
  itemColumns,
  ItemForm,
  photosAllowed,
  toEditableItem,
} from "@/lib/api-schemas/item";

export const Route = createFileRoute("/api/public/me/items")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createMyItem",
        summary: "Posts a new listing for the signed-in person.",
        input: ItemForm,
        output: EditableItem,
        handler: async ({ input, supabase, userId }) => {
          if (!categoryAllowed(input.category)) throw apiError(400, "Choose one of the listed categories");
          const ownFolder = supabase.storage.from("item-images").getPublicUrl(`${userId}/`).data.publicUrl;
          if (!photosAllowed(input.photoUrls, ownFolder)) throw apiError(400, "Add the photos again");
          const { data, error } = await supabase
            .from("items")
            .insert({
              ...itemColumns(input),
              user_id: userId,
              tags: [],
              status: "published",
              is_available: true,
              is_hidden: false,
            })
            .select(EDITABLE_ITEM_COLUMNS)
            .single();
          if (error) throw error;
          return toEditableItem(data);
        },
      }),
    ),
  },
});
