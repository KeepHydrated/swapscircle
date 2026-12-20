import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { FollowPerson } from "@/lib/api-schemas/profile";
import { followingIdsOf, withFollowState } from "@/lib/follows.server";
import { friendProfiles } from "@/lib/friends.server";
import { withStanding } from "@/lib/profile-standing.server";

export const Route = createFileRoute("/api/public/users/$id/following")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listUserFollowing",
        summary: "The people someone follows, newest first.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ people: z.array(FollowPerson) }),
        handler: async ({ input, supabase, userId }) => ({
          people: await withStanding(supabase, await withFollowState(supabase, userId, await friendProfiles(supabase, await followingIdsOf(supabase, input.id), true))),
        }),
      }),
    ),
  },
});
