import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { ItemSummary, toItemSummary } from "@/lib/api-schemas/item";
import { EditableProfile, friendIds, ProfileEdit, zipOrNull } from "@/lib/api-schemas/profile";
import { jpegBytes } from "@/lib/api-schemas/trade";
import { saveApproxLocation } from "@/lib/approx-location.server";
import { followCounts } from "@/lib/follows.server";
import { incomingRequesterIds } from "@/lib/friendship.server";
import { likeCounts, likedItemIds } from "@/lib/liked-items.server";

export const Route = createFileRoute("/api/public/me/profile")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyProfile",
        summary: "The signed-in person's own profile, standing and published listings.",
        output: z.object({
          name: z.string(),
          // The username as stored, for the edit form; empty when the person has none yet.
          username: z.string(),
          location: z.string().nullable(),
          avatarUrl: z.string().nullable(),
          bio: z.string().nullable(),
          memberSince: z.number().nullable(),
          tradesCompleted: z.number(),
          rating: z.number().nullable(),
          reviewCount: z.number(),
          friendCount: z.number(),
          // How many friend requests wait for this person's answer.
          friendRequestCount: z.number(),
          followerCount: z.number(),
          followingCount: z.number(),
          items: z.array(ItemSummary),
        }),
        handler: async ({ supabase, userId, request }) => {
          // Installed apps load this when they open, so it is where the phone's approximate city is noted for staff.
          const [profile, reviews, trades, items, friends, asking, follows] = await Promise.all([
            supabase.from("profiles").select("name, username, avatar_url, bio, location, created_at").eq("id", userId).maybeSingle(),
            supabase.from("reviews").select("rating").eq("reviewee_id", userId),
            supabase
              .from("trade_conversations")
              .select("id", { count: "exact", head: true })
              .eq("status", "completed")
              .or(`requester_id.eq.${userId},owner_id.eq.${userId}`),
            supabase
              .from("items")
              .select("id, name, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, user_id")
              .eq("user_id", userId)
              .eq("status", "published")
              .order("created_at", { ascending: false })
              .limit(200),
            supabase
              .from("friend_requests")
              .select("requester_id, recipient_id")
              .eq("status", "accepted")
              .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`)
              .limit(1000),
            incomingRequesterIds(supabase, userId),
            followCounts(supabase, userId),
            saveApproxLocation(supabase, request),
          ]);
          if (profile.error) throw profile.error;
          if (reviews.error) throw reviews.error;
          if (trades.error) throw trades.error;
          if (items.error) throw items.error;
          if (friends.error) throw friends.error;
          const liked = await likedItemIds(supabase, userId, items.data.map((item) => item.id));
          const counts = await likeCounts(supabase, items.data.map((item) => item.id));
          const ratings = reviews.data.map((review) => review.rating);
          const joined = profile.data?.created_at ? new Date(profile.data.created_at).getFullYear() : Number.NaN;
          return {
            name: profile.data?.username || profile.data?.name || "SwapsCircle member",
            username: profile.data?.username ?? "",
            location: zipOrNull(profile.data?.location ?? null),
            avatarUrl: profile.data?.avatar_url ?? null,
            bio: profile.data?.bio ?? null,
            memberSince: Number.isNaN(joined) ? null : joined,
            tradesCompleted: trades.count ?? 0,
            rating: ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
            reviewCount: ratings.length,
            friendCount: friendIds(friends.data, userId).length,
            friendRequestCount: asking.length,
            ...follows,
            items: items.data.map((item) => toItemSummary(item, liked.has(item.id), userId, counts.get(item.id))),
          };
        },
      }),
      apiPatch({
        name: "updateMyProfile",
        summary: "Changes the signed-in person's username, bio, ZIP code or profile photo.",
        input: ProfileEdit,
        output: EditableProfile,
        handler: async ({ input, supabase, userId }) => {
          const changes: { username?: string; name?: string; bio?: string; location?: string; avatar_url?: string } = {};
          // The website saves the username as the display name too.
          if (input.username !== undefined) Object.assign(changes, { username: input.username, name: input.username });
          if (input.bio !== undefined) changes.bio = input.bio;
          if (input.location !== undefined) changes.location = input.location;
          if (input.photo !== undefined) {
            const bytes = jpegBytes(input.photo);
            if (!bytes) throw apiError(400, "The photo must be a JPEG image");
            // The same bucket and per-person folder the website uploads profile photos to.
            const upload = await supabase.storage
              .from("avatars")
              .upload(`${userId}/${userId}-${Date.now()}.jpg`, bytes, { contentType: "image/jpeg" });
            if (upload.error) throw upload.error;
            changes.avatar_url = supabase.storage.from("avatars").getPublicUrl(upload.data.path).data.publicUrl;
          }
          const { data, error } = await supabase
            .from("profiles")
            .update({ ...changes, updated_at: new Date().toISOString() })
            .eq("id", userId)
            .select("username, avatar_url, bio, location")
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Profile not found");
          return {
            username: data.username ?? "",
            avatarUrl: data.avatar_url,
            bio: data.bio,
            location: zipOrNull(data.location),
          };
        },
      }),
    ),
  },
});
