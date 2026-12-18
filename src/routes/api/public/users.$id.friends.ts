import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Friend } from "@/lib/api-schemas/profile";
import { friendIdsOf, friendProfiles } from "@/lib/friends.server";

export const Route = createFileRoute("/api/public/users/$id/friends")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listUserFriends",
        summary: "Another person's friends, by name.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ friends: z.array(Friend) }),
        handler: async ({ input, supabase }) => ({ friends: await friendProfiles(supabase, await friendIdsOf(supabase, input.id)) }),
      }),
    ),
  },
});
