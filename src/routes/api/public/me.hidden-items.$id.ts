import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/me/hidden-items/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "unhideItem",
        summary: "Shows a hidden listing to the signed-in person again.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("rejections").delete().eq("id", input.id).eq("user_id", userId);
          if (error) throw error;
          return { id: input.id };
        },
      }),
    ),
  },
});
