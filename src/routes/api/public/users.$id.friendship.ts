import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPatch, apiPost } from "@/lib/api-route";
import { canRequestFriend, Friendship, friendshipFrom } from "@/lib/api-schemas/profile";
import { blockedEitherWay, requestsBetween } from "@/lib/friendship.server";
import { insertFollow } from "@/lib/follows.server";

const Result = z.object({ friendship: Friendship });

export const Route = createFileRoute("/api/public/users/$id/friendship")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "requestFriend",
        summary: "Sends someone a friend request from the signed-in person.",
        input: z.object({ id: z.uuid() }),
        output: Result,
        handler: async ({ input, supabase, userId }) => {
          const [rows, blocked] = await Promise.all([requestsBetween(supabase, userId, input.id), blockedEitherWay(supabase, userId, input.id)]);
          if (!canRequestFriend(userId, input.id, friendshipFrom(rows, userId), blocked)) throw apiError(409, "A friend request can't be sent to this person");
          const person = await supabase.from("public_profiles").select("id").eq("id", input.id).maybeSingle();
          if (person.error) throw person.error;
          if (!person.data) throw apiError(404, "Profile not found");
          // A declined request is cleared so that asking again leaves one request between the two.
          const declined = rows.filter((row) => row.status === "rejected").map((row) => row.id);
          if (declined.length > 0) {
            const cleared = await supabase.from("friend_requests").delete().in("id", declined);
            if (cleared.error) throw cleared.error;
          }
          const { error } = await supabase.from("friend_requests").insert({ requester_id: userId, recipient_id: input.id, status: "pending" });
          if (error) throw error;
          await insertFollow(supabase, userId, input.id);
          return { friendship: "requested" as const };
        },
      }),
      apiPatch({
        name: "answerFriendRequest",
        summary: "Accepts or declines the friend request someone sent the signed-in person.",
        input: z.object({ id: z.uuid(), accept: z.boolean() }),
        output: Result,
        handler: async ({ input, supabase, userId }) => {
          if (input.accept && (userId === input.id || await blockedEitherWay(supabase, userId, input.id))) {
            throw apiError(409, "You can't follow this person");
          }
          // Only the person who was asked can answer, and only while the request still waits.
          const { data, error } = await supabase
            .from("friend_requests")
            .update({ status: input.accept ? "accepted" : "rejected" })
            .eq("requester_id", input.id)
            .eq("recipient_id", userId)
            .eq("status", "pending")
            .select("id");
          if (error) throw error;
          if (data.length === 0) throw apiError(404, "No friend request from this person");
          if (input.accept) await insertFollow(supabase, userId, input.id);
          return { friendship: input.accept ? ("friends" as const) : ("none" as const) };
        },
      }),
      apiDelete({
        name: "removeFriendship",
        summary: "Takes back a friend request the signed-in person sent, or ends a friendship.",
        input: z.object({ id: z.uuid() }),
        output: Result,
        handler: async ({ input, supabase, userId }) => {
          const rows = await requestsBetween(supabase, userId, input.id);
          // A request the other person sent is answered, not removed: it stays until they or the answer end it.
          const mine = rows.filter((row) => row.status === "accepted" || (row.status === "pending" && row.requester_id === userId)).map((row) => row.id);
          if (mine.length > 0) {
            const { error } = await supabase.from("friend_requests").delete().in("id", mine);
            if (error) throw error;
          }
          const unfollow = await supabase.from("profile_follows").delete().eq("follower_id", userId).eq("following_id", input.id);
          if (unfollow.error) throw unfollow.error;
          return { friendship: friendshipFrom(rows.filter((row) => !mine.includes(row.id)), userId) };
        },
      }),
    ),
  },
});
