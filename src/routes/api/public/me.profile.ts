import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ItemSummary, toItemSummary } from "@/lib/api-schemas/item";
import { likedItemIds } from "@/lib/liked-items.server";

export const Route = createFileRoute("/api/public/me/profile")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyProfile",
        summary: "The signed-in person's own profile, standing and published listings.",
        output: z.object({
          name: z.string(),
          avatarUrl: z.string().nullable(),
          bio: z.string().nullable(),
          memberSince: z.number().nullable(),
          tradesCompleted: z.number(),
          rating: z.number().nullable(),
          reviewCount: z.number(),
          items: z.array(ItemSummary),
        }),
        handler: async ({ supabase, userId }) => {
          const [profile, reviews, trades, items] = await Promise.all([
            supabase.from("profiles").select("name, username, avatar_url, bio, created_at").eq("id", userId).maybeSingle(),
            supabase.from("reviews").select("rating").eq("reviewee_id", userId),
            supabase
              .from("trade_conversations")
              .select("id", { count: "exact", head: true })
              .eq("status", "completed")
              .or(`requester_id.eq.${userId},owner_id.eq.${userId}`),
            supabase
              .from("items")
              .select("id, name, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories")
              .eq("user_id", userId)
              .eq("status", "published")
              .order("created_at", { ascending: false })
              .limit(200),
          ]);
          if (profile.error) throw profile.error;
          if (reviews.error) throw reviews.error;
          if (trades.error) throw trades.error;
          if (items.error) throw items.error;
          const liked = await likedItemIds(supabase, userId, items.data.map((item) => item.id));
          const ratings = reviews.data.map((review) => review.rating);
          const joined = profile.data?.created_at ? new Date(profile.data.created_at).getFullYear() : Number.NaN;
          return {
            name: profile.data?.username || profile.data?.name || "SwapsCircle member",
            avatarUrl: profile.data?.avatar_url ?? null,
            bio: profile.data?.bio ?? null,
            memberSince: Number.isNaN(joined) ? null : joined,
            tradesCompleted: trades.count ?? 0,
            rating: ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
            reviewCount: ratings.length,
            items: items.data.map((item) => toItemSummary(item, liked.has(item.id))),
          };
        },
      }),
    ),
  },
});
