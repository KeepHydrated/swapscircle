import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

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
        // draftId: the unfinished listing this one was finished from, which becomes the posted listing.
        input: ItemForm.extend({ draftId: z.uuid().optional() }),
        output: EditableItem,
        handler: async ({ input, supabase, userId }) => {
          if (!categoryAllowed(input.category)) throw apiError(400, "Choose one of the listed categories");
          const ownFolder = supabase.storage.from("item-images").getPublicUrl(`${userId}/`).data.publicUrl;
          if (!photosAllowed(input.photoUrls, ownFolder)) throw apiError(400, "Add the photos again");
          const { draftId, ...form } = input;
          if (draftId) {
            const posted = await supabase
              .from("items")
              .update({ ...itemColumns(form), status: "published", created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
              .eq("id", draftId)
              .eq("user_id", userId)
              .eq("status", "draft")
              .select(EDITABLE_ITEM_COLUMNS)
              .maybeSingle();
            if (posted.error) throw posted.error;
            // A draft that is already gone is simply posted as a new listing.
            if (posted.data) return toEditableItem(posted.data);
          }
          const { data, error } = await supabase
            .from("items")
            .insert({
              // Sub-categories are saved as tags; an older app that sends none saves an empty list.
              tags: [],
              ...itemColumns(form),
              user_id: userId,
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
