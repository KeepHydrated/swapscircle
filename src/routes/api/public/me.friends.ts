import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Friend, friendIds } from "@/lib/api-schemas/profile";
import { friendProfiles } from "@/lib/friends.server";

export const Route = createFileRoute("/api/public/me/friends")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyFriends",
        summary: "The signed-in person's friends, by name.",
        output: z.object({ friends: z.array(Friend) }),
        handler: async ({ supabase, userId }) => {
          const requests = await supabase
            .from("friend_requests")
            .select("requester_id, recipient_id")
            .eq("status", "accepted")
            .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`)
            .limit(1000);
          if (requests.error) throw requests.error;
          return { friends: await friendProfiles(supabase, friendIds(requests.data, userId)) };
        },
      }),
    ),
  },
});
