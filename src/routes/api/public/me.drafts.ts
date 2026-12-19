import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import {
  canSaveAnotherDraft,
  categoryAllowed,
  draftColumns,
  ITEM_DRAFT_COLUMNS,
  ItemDraft,
  ItemDraftForm,
  MAX_ITEM_DRAFTS,
  photosAllowed,
  toItemDraft,
} from "@/lib/api-schemas/item";

export const Route = createFileRoute("/api/public/me/drafts")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyDrafts",
        summary: "The signed-in person's unfinished listings, the most recently saved first.",
        output: z.object({ drafts: z.array(ItemDraft), max: z.number() }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("items")
            .select(ITEM_DRAFT_COLUMNS)
            .eq("user_id", userId)
            .eq("status", "draft")
            .order("updated_at", { ascending: false });
          if (error) throw error;
          return { drafts: data.map(toItemDraft), max: MAX_ITEM_DRAFTS };
        },
      }),
      apiPost({
        name: "saveMyDraft",
        summary: "Keeps an unfinished listing for later; a person can keep five.",
        input: ItemDraftForm,
        output: ItemDraft,
        handler: async ({ input, supabase, userId }) => {
          if (input.category && !categoryAllowed(input.category)) throw apiError(400, "Choose one of the listed categories");
          const ownFolder = supabase.storage.from("item-images").getPublicUrl(`${userId}/`).data.publicUrl;
          if (!photosAllowed(input.photoUrls, ownFolder)) throw apiError(400, "Add the photos again");
          const saved = await supabase
            .from("items")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .eq("status", "draft");
          if (saved.error) throw saved.error;
          if (!canSaveAnotherDraft(saved.count ?? 0)) throw apiError(409, "You already have 5 drafts");
          const { data, error } = await supabase
            .from("items")
            .insert({ ...draftColumns(input), user_id: userId, status: "draft", is_available: true, is_hidden: false })
            .select(ITEM_DRAFT_COLUMNS)
            .single();
          if (error) throw error;
          return toItemDraft(data);
        },
      }),
    ),
  },
});
