import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Friend, friendIds } from "@/lib/api-schemas/profile";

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
          const ids = friendIds(requests.data, userId);
          if (ids.length === 0) return { friends: [] };
          const profiles = await supabase.from("public_profiles").select("id, username, name, avatar_url").in("id", ids);
          if (profiles.error) throw profiles.error;
          const byId = new Map(profiles.data.map((profile) => [profile.id, profile]));
          return {
            friends: ids
              .map((id) => {
                const profile = byId.get(id);
                return {
                  userId: id,
                  name: profile?.username || profile?.name || "SwapsCircle member",
                  avatarUrl: profile?.avatar_url ?? null,
                };
              })
              .sort((a, b) => a.name.localeCompare(b.name)),
          };
        },
      }),
    ),
  },
});
