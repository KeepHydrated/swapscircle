import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { itemPhotos } from "@/lib/api-schemas/item";
import { CompletedTrade, isoOrNull, tradeItemIds, tradeReviews } from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/me/trades")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyCompletedTrades",
        summary: "The signed-in person's finished trades with both people's reviews, the most recent first.",
        output: z.object({ trades: z.array(CompletedTrade) }),
        handler: async ({ supabase, userId }) => {
          const conversations = await supabase
            .from("trade_conversations")
            .select(
              "id, requester_id, owner_id, requester_item_id, owner_item_id, requester_item_ids, owner_item_ids, completed_at, updated_at",
            )
            .eq("status", "completed")
            .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
            .order("completed_at", { ascending: false, nullsFirst: false })
            .limit(100);
          if (conversations.error) throw conversations.error;
          const rows = conversations.data.map((row) => {
            const iAmRequester = row.requester_id === userId;
            const requesterIds = tradeItemIds(row.requester_item_ids, row.requester_item_id);
            const ownerIds = tradeItemIds(row.owner_item_ids, row.owner_item_id);
            return {
              row,
              otherId: iAmRequester ? row.owner_id : row.requester_id,
              myIds: iAmRequester ? requesterIds : ownerIds,
              theirIds: iAmRequester ? ownerIds : requesterIds,
            };
          });
          if (rows.length === 0) return { trades: [] };

          const itemIds = [...new Set(rows.flatMap((entry) => [...entry.myIds, ...entry.theirIds]))];
          const [profiles, items, reviews] = await Promise.all([
            supabase
              .from("public_profiles")
              .select("id, name, username, avatar_url")
              .in("id", [...new Set(rows.map((entry) => entry.otherId))]),
            itemIds.length > 0
              ? supabase.from("items").select("id, name, image_url, image_urls").in("id", itemIds)
              : Promise.resolve({ data: [], error: null }),
            supabase
              .from("reviews")
              .select("trade_conversation_id, reviewer_id, rating, comment")
              .in(
                "trade_conversation_id",
                rows.map((entry) => entry.row.id),
              ),
          ]);
          if (profiles.error) throw profiles.error;
          if (items.error) throw items.error;
          if (reviews.error) throw reviews.error;
          const profileById = new Map(profiles.data.map((profile) => [profile.id, profile]));
          const itemById = new Map(items.data.map((item) => [item.id, item]));
          const side = (ids: string[]) =>
            ids.flatMap((id) => {
              const item = itemById.get(id);
              return item ? [{ id: item.id, name: item.name, imageUrl: itemPhotos(item)[0] ?? null }] : [];
            });

          return {
            trades: rows.map(({ row, otherId, myIds, theirIds }) => {
              const profile = profileById.get(otherId);
              return {
                id: row.id,
                otherUserId: otherId,
                otherName: profile?.username || profile?.name || "SwapsCircle member",
                otherAvatarUrl: profile?.avatar_url ?? null,
                completedAt: isoOrNull(row.completed_at ?? row.updated_at),
                theirItems: side(theirIds),
                myItems: side(myIds),
                ...tradeReviews(
                  reviews.data.filter((review) => review.trade_conversation_id === row.id),
                  userId,
                ),
              };
            }),
          };
        },
      }),
    ),
  },
});
