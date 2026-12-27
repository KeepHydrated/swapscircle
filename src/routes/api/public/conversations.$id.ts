import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { itemPhotos } from "@/lib/api-schemas/item";
import {
  canCancelTrade,
  canRespondToTrade,
  canTakeBackAcceptance,
  tradeAcceptance,
  TradeDetails,
  tradeItemIds,
} from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/conversations/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTradeDetails",
        summary: "The items on each side of one of the signed-in person's trade chats, and the trade's status.",
        input: z.object({ id: z.uuid() }),
        output: TradeDetails,
        handler: async ({ input, supabase, userId }) => {
          const conversation = await supabase
            .from("trade_conversations")
            .select(
              "id, requester_id, owner_id, requester_item_id, owner_item_id, requester_item_ids, owner_item_ids, status, is_support, requester_accepted, owner_accepted",
            )
            .eq("id", input.id)
            .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
            .maybeSingle();
          if (conversation.error) throw conversation.error;
          const row = conversation.data;
          if (!row) throw apiError(404, "Conversation not found");
          const iAmRequester = row.requester_id === userId;
          const requesterIds = tradeItemIds(row.requester_item_ids, row.requester_item_id);
          const ownerIds = tradeItemIds(row.owner_item_ids, row.owner_item_id);
          const myIds = iAmRequester ? requesterIds : ownerIds;
          const theirIds = iAmRequester ? ownerIds : requesterIds;
          const allIds = [...new Set([...myIds, ...theirIds])];
          const [profile, items] = await Promise.all([
            supabase
              .from("public_profiles")
              .select("id, name, username, avatar_url")
              .eq("id", iAmRequester ? row.owner_id : row.requester_id)
              .maybeSingle(),
            allIds.length > 0
              ? supabase.from("items").select("id, name, image_url, image_urls").in("id", allIds)
              : Promise.resolve({ data: [], error: null }),
          ]);
          if (profile.error) throw profile.error;
          if (items.error) throw items.error;
          const itemById = new Map(items.data.map((item) => [item.id, item]));
          const side = (ids: string[]) =>
            ids.flatMap((id) => {
              const item = itemById.get(id);
              return item ? [{ id: item.id, name: item.name, imageUrl: itemPhotos(item)[0] ?? null }] : [];
            });
          const acceptance = tradeAcceptance({
            viewerIsRequester: iAmRequester,
            requesterAccepted: row.requester_accepted,
            ownerAccepted: row.owner_accepted,
          });
          return {
            id: row.id,
            otherName: row.is_support
              ? "SwapsCircle Support"
              : profile.data?.username || profile.data?.name || "SwapsCircle member",
            otherAvatarUrl: row.is_support ? null : (profile.data?.avatar_url ?? null),
            // Taken from the trade itself: a person with no profile row still has a page with their listings.
            otherUserId: row.is_support ? null : iAmRequester ? row.owner_id : row.requester_id,
            status: row.status,
            theirItems: side(theirIds),
            myItems: side(myIds),
            canCancel: canCancelTrade({
              viewerId: userId,
              requesterId: row.requester_id,
              status: row.status,
              isSupport: row.is_support,
            }),
            ...acceptance,
            canRespond: canRespondToTrade({
              status: row.status,
              isSupport: row.is_support,
              viewerIsRequester: iAmRequester,
              ...acceptance,
            }),
            canTakeBack: !row.is_support && canTakeBackAcceptance({ status: row.status, ...acceptance }),
          };
        },
      }),
    ),
  },
});
