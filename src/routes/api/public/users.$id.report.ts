import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { isSelf, UserReport, userReportMessage } from "@/lib/api-schemas/report";
import { profileStanding } from "@/lib/profile-standing.server";

export const Route = createFileRoute("/api/public/users/$id/report")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reportUser",
        summary: "Reports a person to SwapsCircle's admins with a reason and a description.",
        input: UserReport,
        output: z.object({ reported: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (isSelf(userId, input.id)) throw apiError(403, "You can't report yourself");
          const standing = await profileStanding(supabase, input.id, true);
          // The same table the website's reports go to, so it shows in the admin Reports tab.
          const { error } = await supabase.from("reports").insert({
            reporter_id: userId,
            type: "general",
            message: userReportMessage({ id: input.id, name: standing?.name ?? "SwapsCircle member" }, input.reason, input.details),
          });
          if (error) throw error;
          return { reported: true };
        },
      }),
    ),
  },
});
