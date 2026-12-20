import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { FollowPerson } from "@/lib/api-schemas/profile";
import { withFollowState } from "@/lib/follows.server";
import { friendProfiles } from "@/lib/friends.server";
import { likerIdsOf } from "@/lib/likes.server";
import { withStanding } from "@/lib/profile-standing.server";

export const Route = createFileRoute("/api/public/items/$id/likers")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listItemLikers",
        summary: "The people who liked one of the signed-in person's own listings, newest first.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ people: z.array(FollowPerson) }),
        handler: async ({ input, supabase, userId }) => ({
          people: await withStanding(supabase, await withFollowState(supabase, userId, await friendProfiles(supabase, await likerIdsOf(supabase, input.id, userId), true))),
        }),
      }),
    ),
  },
});
