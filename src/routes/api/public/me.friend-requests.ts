import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Friend } from "@/lib/api-schemas/profile";
import { friendProfiles } from "@/lib/friends.server";
import { incomingRequesterIds } from "@/lib/friendship.server";

export const Route = createFileRoute("/api/public/me/friend-requests")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyFriendRequests",
        summary: "The people whose friend requests wait for the signed-in person's answer.",
        output: z.object({ requests: z.array(Friend) }),
        handler: async ({ supabase, userId }) => ({ requests: await friendProfiles(supabase, await incomingRequesterIds(supabase, userId)) }),
      }),
    ),
  },
});
