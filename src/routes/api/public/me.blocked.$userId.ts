import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/me/blocked/$userId")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "unblockPerson",
        summary: "Removes the signed-in person's block on someone.",
        input: z.object({ userId: z.uuid() }),
        output: z.object({ userId: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("blocked_users").delete().eq("blocker_id", userId).eq("blocked_id", input.userId);
          if (error) throw error;
          return { userId: input.userId };
        },
      }),
    ),
  },
});
