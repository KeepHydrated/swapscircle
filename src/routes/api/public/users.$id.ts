import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { ItemSummary, toItemSummary } from "@/lib/api-schemas/item";
import { Friendship } from "@/lib/api-schemas/profile";
import { isFollowing } from "@/lib/follows.server";
import { friendIdsOf } from "@/lib/friends.server";
import { friendshipWith } from "@/lib/friendship.server";
import { likeCounts, likedItemIds } from "@/lib/liked-items.server";
import { profileStanding, profileTotals } from "@/lib/profile-standing.server";

export const Route = createFileRoute("/api/public/users/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getUserProfile",
        summary: "Another person's public profile, standing and the listings they have up for trade.",
        // Open to signed-out visitors, who get the public part only: totals but no follow or friend standing, and zero for the friend count.
        public: true,
        input: z.object({ id: z.uuid() }),
        output: z.object({
          name: z.string(),
          avatarUrl: z.string().nullable(),
          bio: z.string().nullable(),
          memberSince: z.number().nullable(),
          tradesCompleted: z.number(),
          rating: z.number().nullable(),
          reviewCount: z.number(),
          friendCount: z.number(),
          // Where the caller stands with this person; null on their own profile and across a block, where no friend action is offered.
          friendship: Friendship.nullable(),
          followerCount: z.number(),
          followingCount: z.number(),
          // Whether the caller follows this person; null on their own profile and across a block, where no Follow is offered.
          following: z.boolean().nullable(),
          items: z.array(ItemSummary),
          // The profile's page on the website, for sharing.
          webUrl: z.string(),
        }),
        handler: async ({ input, supabase, userId, request }) => {
          const site = process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin;
          const [standing, items, friends, friendship, follows, following] = await Promise.all([
            profileStanding(supabase, input.id, true),
            supabase
              .from("items")
              .select("id, name, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, user_id, is_available")
              .eq("user_id", input.id)
              .eq("status", "published")
              .eq("is_hidden", false)
              .order("created_at", { ascending: false })
              .limit(200),
            userId ? friendIdsOf(supabase, input.id) : [],
            userId ? friendshipWith(supabase, userId, input.id) : null,
            profileTotals(supabase, input.id),
            userId ? isFollowing(supabase, userId, input.id) : false,
          ]);
          if (items.error) throw items.error;
          // Someone with no profile row still has a page while they have listings or a history; an unknown ID does not.
          const known = standing !== null && (standing.memberSince !== null || items.data.length > 0 || standing.tradesCompleted > 0);
          if (!standing || !known) throw apiError(404, "Profile not found");
          const listed = items.data.filter((item) => item.is_available !== false);
          const ids = listed.map((item) => item.id);
          const [liked, counts] = await Promise.all([likedItemIds(supabase, userId, ids), likeCounts(supabase, ids)]);
          return {
            ...standing,
            friendCount: friends.length,
            friendship,
            followerCount: follows.followerCount,
            followingCount: follows.followingCount,
            // friendshipWith is null for the caller's own profile and across a block.
            following: friendship === null ? null : following,
            webUrl: `${site.replace(/\/$/, "")}/other-person-profile?userId=${input.id}`,
            items: listed.map((item) => toItemSummary(item, liked.has(item.id), userId, counts.get(item.id))),
          };
        },
      }),
    ),
  },
});
