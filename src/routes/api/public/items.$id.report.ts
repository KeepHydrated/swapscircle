import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { isOwnItem } from "@/lib/api-schemas/item";
import { ItemReport, itemReportMessage } from "@/lib/api-schemas/report";

export const Route = createFileRoute("/api/public/items/$id/report")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reportItem",
        summary: "Reports a listing to SwapsCircle's admins with a reason and a description.",
        input: ItemReport,
        output: z.object({ reported: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const item = await supabase.from("items").select("id, name, user_id").eq("id", input.id).maybeSingle();
          if (item.error) throw item.error;
          if (!item.data) throw apiError(404, "Item not found");
          if (isOwnItem(item.data.user_id, userId)) throw apiError(403, "You can't report your own listing");
          // The same row the website's "Report item" writes, so it shows in the admin Reports tab.
          const { error } = await supabase.from("reports").insert({
            reporter_id: userId,
            type: "general",
            message: itemReportMessage(item.data, input.reason, input.details),
          });
          if (error) throw error;
          return { reported: true };
        },
      }),
    ),
  },
});
