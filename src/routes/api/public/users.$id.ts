import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { ItemSummary, toItemSummary } from "@/lib/api-schemas/item";
import { friendIdsOf } from "@/lib/friends.server";
import { likeCounts, likedItemIds } from "@/lib/liked-items.server";

export const Route = createFileRoute("/api/public/users/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getUserProfile",
        summary: "Another person's public profile, standing and the listings they have up for trade.",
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
          items: z.array(ItemSummary),
        }),
        handler: async ({ input, supabase, userId }) => {
          const [profile, reviews, trades, items, friends] = await Promise.all([
            // The public view: no email and no private settings.
            supabase.from("public_profiles").select("name, username, avatar_url, bio, created_at").eq("id", input.id).maybeSingle(),
            supabase.from("reviews").select("rating").eq("reviewee_id", input.id),
            supabase
              .from("trade_conversations")
              .select("id", { count: "exact", head: true })
              .eq("status", "completed")
              .or(`requester_id.eq.${input.id},owner_id.eq.${input.id}`),
            supabase
              .from("items")
              .select("id, name, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, user_id, is_available")
              .eq("user_id", input.id)
              .eq("status", "published")
              .eq("is_hidden", false)
              .order("created_at", { ascending: false })
              .limit(200),
            friendIdsOf(supabase, input.id),
          ]);
          if (profile.error) throw profile.error;
          if (reviews.error) throw reviews.error;
          if (trades.error) throw trades.error;
          if (items.error) throw items.error;
          if (!profile.data) throw apiError(404, "Profile not found");
          const listed = items.data.filter((item) => item.is_available !== false);
          const ids = listed.map((item) => item.id);
          const [liked, counts] = await Promise.all([likedItemIds(supabase, userId, ids), likeCounts(supabase, ids)]);
          const ratings = reviews.data.map((review) => review.rating);
          const joined = profile.data.created_at ? new Date(profile.data.created_at).getFullYear() : Number.NaN;
          return {
            name: profile.data.username || profile.data.name || "SwapsCircle member",
            avatarUrl: profile.data.avatar_url,
            bio: profile.data.bio,
            memberSince: Number.isNaN(joined) ? null : joined,
            tradesCompleted: trades.count ?? 0,
            rating: ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
            reviewCount: ratings.length,
            friendCount: friends.length,
            items: listed.map((item) => toItemSummary(item, liked.has(item.id), userId, counts.get(item.id))),
          };
        },
      }),
    ),
  },
});
