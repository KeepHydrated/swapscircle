import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { canFollow } from "@/lib/api-schemas/profile";
import { followCounts, isFollowing, notifyFollow } from "@/lib/follows.server";
import { blockedEitherWay } from "@/lib/friendship.server";

// Whether the signed-in person now follows them, and how many followers that person has.
const Result = z.object({ following: z.boolean(), followerCount: z.number() });

export const Route = createFileRoute("/api/public/users/$id/follow")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "followUser",
        summary: "The signed-in person starts following someone; nothing needs accepting.",
        input: z.object({ id: z.uuid() }),
        output: Result,
        handler: async ({ input, supabase, userId }) => {
          if (!canFollow(userId, input.id, await blockedEitherWay(supabase, userId, input.id))) throw apiError(409, "You can't follow this person");
          if (!(await isFollowing(supabase, userId, input.id))) {
            const { error } = await supabase.from("profile_follows").insert({ follower_id: userId, following_id: input.id });
            // Following someone already followed changes nothing.
            if (error && error.code !== "23505") throw error;
            if (!error) await notifyFollow(supabase, userId, input.id);
          }
          return { following: true, followerCount: (await followCounts(supabase, input.id)).followerCount };
        },
      }),
      apiDelete({
        name: "unfollowUser",
        summary: "The signed-in person stops following someone.",
        input: z.object({ id: z.uuid() }),
        output: Result,
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("profile_follows").delete().eq("follower_id", userId).eq("following_id", input.id);
          if (error) throw error;
          return { following: false, followerCount: (await followCounts(supabase, input.id)).followerCount };
        },
      }),
    ),
  },
});
