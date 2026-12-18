import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { MAX_ITEM_PHOTOS, POSTING_CATEGORIES, POSTING_SUBCATEGORIES } from "@/lib/api-schemas/item";

export const Route = createFileRoute("/api/public/item-form-options")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getItemFormOptions",
        summary: "The categories and sub-categories a listing can be posted in and how many photos it can have.",
        public: true,
        output: z.object({
          categories: z.array(z.string()),
          maxPhotos: z.number(),
          subcategories: z.record(z.string(), z.array(z.string())),
        }),
        handler: () => ({
          categories: [...POSTING_CATEGORIES],
          maxPhotos: MAX_ITEM_PHOTOS,
          subcategories: Object.fromEntries(Object.entries(POSTING_SUBCATEGORIES).map(([category, names]) => [category, [...names]])),
        }),
      }),
    ),
  },
});
