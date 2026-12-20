import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { likeCounts, likedItemIds } from "@/lib/liked-items.server";
import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { ItemDetail, ItemOwner, itemPhotos, priceRangeLabel, readItemTags, toItemSummary } from "@/lib/api-schemas/item";
import { matchingOwnItem } from "@/lib/api-schemas/match";
import { profileStanding } from "@/lib/profile-standing.server";
import { ownMatchableItems } from "@/lib/own-matchable-items.server";

export const Route = createFileRoute("/api/public/items/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getItem",
        summary: "One published listing with its photos and what its owner wants in return.",
        public: true,
        input: z.object({ id: z.uuid() }),
        output: ItemDetail,
        handler: async ({ input, supabase, request, userId }) => {
          const { data, error } = await supabase
            .from("items")
            .select(
              "id, name, description, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, looking_for_conditions, looking_for_price_ranges, looking_for_description, tags, user_id, is_available",
            )
            .eq("id", input.id)
            .eq("status", "published")
            .eq("is_hidden", false)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Item not found");
          const site = process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin;
          const counts = await likeCounts(supabase, [data.id]);
          // The same both-ways rule as Browse and Matches; your own, taken and blocked people's listings never match.
          const own = userId && data.user_id !== userId && data.is_available !== false ? await ownMatchableItems(supabase, userId) : null;
          const canMatch = own !== null && !own.inTrade.has(data.id) && !(data.user_id && own.blockedIds.has(data.user_id));
          const myItem = canMatch ? matchingOwnItem(own.myItems, data) : null;
          // A few old listings carry an owner ID that is not a real account ID: they show no owner instead of failing.
          const ownerId = ItemOwner.shape.userId.safeParse(data.user_id).success ? data.user_id : null;
          const standing = ownerId ? await profileStanding(supabase, ownerId, true) : null;
          return {
            owner:
              standing && ownerId
                ? {
                    userId: ownerId,
                    name: standing.name,
                    avatarUrl: standing.avatarUrl,
                    rating: standing.rating,
                    reviewCount: standing.reviewCount,
                    memberSince: standing.memberSince,
                    tradesCompleted: standing.tradesCompleted,
                  }
                : null,
            myItemId: myItem?.id ?? null,
            myItemName: myItem?.name ?? null,
            myItemImageUrl: myItem ? (itemPhotos(myItem)[0] ?? null) : null,
            ...toItemSummary(data, (await likedItemIds(supabase, userId, [data.id])).has(data.id), userId, counts.get(data.id)),
            description: data.description,
            imageUrls: itemPhotos(data),
            wantsConditions: data.looking_for_conditions ?? [],
            wantsPriceRanges: (data.looking_for_price_ranges ?? []).map(priceRangeLabel),
            wantsDescription: data.looking_for_description,
            subcategory: readItemTags(data).subcategory || null,
            webUrl: `${site.replace(/\/$/, "")}/item/${data.id}`,
          };
        },
      }),
    ),
  },
});
