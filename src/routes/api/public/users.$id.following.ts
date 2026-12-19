import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Friend } from "@/lib/api-schemas/profile";
import { followingIdsOf } from "@/lib/follows.server";
import { friendProfiles } from "@/lib/friends.server";

export const Route = createFileRoute("/api/public/users/$id/following")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listUserFollowing",
        summary: "The people someone follows, newest first.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ people: z.array(Friend) }),
        handler: async ({ input, supabase }) => ({ people: await friendProfiles(supabase, await followingIdsOf(supabase, input.id), true) }),
      }),
    ),
  },
});
