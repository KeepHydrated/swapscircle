import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPut } from "@/lib/api-route";
import {
  categoryAllowed,
  draftColumns,
  ITEM_DRAFT_COLUMNS,
  ItemDraft,
  ItemDraftForm,
  itemPhotos,
  photosAllowed,
  toItemDraft,
} from "@/lib/api-schemas/item";

export const Route = createFileRoute("/api/public/me/drafts/$id")({
  server: {
    handlers: apiHandlers(
      apiPut({
        name: "updateMyDraft",
        summary: "Saves changes to one of the signed-in person's unfinished listings.",
        input: ItemDraftForm.extend({ id: z.uuid() }),
        output: ItemDraft,
        handler: async ({ input, supabase, userId }) => {
          const { id, ...form } = input;
          const current = await supabase
            .from("items")
            .select("category, image_url, image_urls")
            .eq("id", id)
            .eq("user_id", userId)
            .eq("status", "draft")
            .maybeSingle();
          if (current.error) throw current.error;
          if (!current.data) throw apiError(404, "Draft not found");
          if (form.category && !categoryAllowed(form.category, current.data.category)) throw apiError(400, "Choose one of the listed categories");
          const ownFolder = supabase.storage.from("item-images").getPublicUrl(`${userId}/`).data.publicUrl;
          if (!photosAllowed(form.photoUrls, ownFolder, itemPhotos(current.data))) throw apiError(400, "Add the photos again");
          const { data, error } = await supabase
            .from("items")
            .update({ ...draftColumns(form), updated_at: new Date().toISOString() })
            .eq("id", id)
            .eq("user_id", userId)
            .eq("status", "draft")
            .select(ITEM_DRAFT_COLUMNS)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Draft not found");
          return toItemDraft(data);
        },
      }),
      apiDelete({
        name: "deleteMyDraft",
        summary: "Throws away one of the signed-in person's unfinished listings.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          // Only a draft is deleted here, never a posted listing.
          const { error } = await supabase.from("items").delete().eq("id", input.id).eq("user_id", userId).eq("status", "draft");
          if (error) throw error;
          return { id: input.id };
        },
      }),
    ),
  },
});
