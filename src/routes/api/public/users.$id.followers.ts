import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Friend } from "@/lib/api-schemas/profile";
import { followerIdsOf } from "@/lib/follows.server";
import { friendProfiles } from "@/lib/friends.server";

export const Route = createFileRoute("/api/public/users/$id/followers")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listUserFollowers",
        summary: "The people who follow someone, newest first.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ people: z.array(Friend) }),
        handler: async ({ input, supabase }) => ({ people: await friendProfiles(supabase, await followerIdsOf(supabase, input.id), true) }),
      }),
    ),
  },
});
