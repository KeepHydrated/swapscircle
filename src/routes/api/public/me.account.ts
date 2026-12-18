import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/me/account")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteMyAccount",
        summary: "Permanently deletes the signed-in person's account and everything in it.",
        output: z.object({ deleted: z.literal(true) }),
        handler: async ({ supabase }) => {
          // The same service the website's settings use; it acts on the caller's own token and nobody else's.
          const { error } = await supabase.functions.invoke("delete-account");
          if (error) {
            console.error("delete-account failed", error);
            throw apiError(502, "The account could not be deleted");
          }
          return { deleted: true as const };
        },
      }),
    ),
  },
});
