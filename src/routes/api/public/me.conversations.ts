import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { itemPhotos } from "@/lib/api-schemas/item";
import { ConversationSummary, isoOrNull, isUuid } from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/me/conversations")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listConversations",
        summary: "The signed-in person's trade chats, the most recently active first.",
        output: z.object({ conversations: z.array(ConversationSummary) }),
        handler: async ({ supabase, userId }) => {
          const conversations = await supabase
            .from("trade_conversations")
            .select(
              "id, requester_id, owner_id, requester_item_id, owner_item_id, requester_item_ids, owner_item_ids, status, is_support, updated_at",
            )
            .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
            .order("updated_at", { ascending: false })
            .limit(100);
          if (conversations.error) throw conversations.error;
          const rows = conversations.data.map((row) => {
            const iAmRequester = row.requester_id === userId;
            const theirItems = iAmRequester
              ? [...(row.owner_item_ids ?? []), row.owner_item_id]
              : [...(row.requester_item_ids ?? []), row.requester_item_id];
            const myItems = iAmRequester
              ? [...(row.requester_item_ids ?? []), row.requester_item_id]
              : [...(row.owner_item_ids ?? []), row.owner_item_id];
            return {
              row,
              otherId: iAmRequester ? row.owner_id : row.requester_id,
              theirItemId: theirItems.find(isUuid) ?? null,
              myItemId: myItems.find(isUuid) ?? null,
            };
          });
          if (rows.length === 0) return { conversations: [] };

          const otherIds = [...new Set(rows.map((entry) => entry.otherId))];
          const itemIds = [...new Set(rows.flatMap((entry) => [entry.theirItemId, entry.myItemId].filter(isUuid)))];
          const conversationIds = rows.map((entry) => entry.row.id);
          const [profiles, items, messages] = await Promise.all([
            supabase.from("public_profiles").select("id, name, username, avatar_url").in("id", otherIds),
            itemIds.length > 0
              ? supabase.from("items").select("id, name, image_url, image_urls").in("id", itemIds)
              : Promise.resolve({ data: [], error: null }),
            supabase
              .from("trade_messages")
              .select("conversation_id, message, created_at")
              .in("conversation_id", conversationIds)
              .order("created_at", { ascending: false })
              .limit(1000),
          ]);
          if (profiles.error) throw profiles.error;
          if (items.error) throw items.error;
          if (messages.error) throw messages.error;

          const profileById = new Map(profiles.data.map((profile) => [profile.id, profile]));
          const itemById = new Map(items.data.map((item) => [item.id, item]));
          const lastMessage = new Map<string, string>();
          for (const message of messages.data) {
            if (!lastMessage.has(message.conversation_id)) lastMessage.set(message.conversation_id, message.message);
          }

          return {
            conversations: rows.map(({ row, otherId, theirItemId, myItemId }) => {
              const profile = profileById.get(otherId);
              const item = theirItemId ? itemById.get(theirItemId) : undefined;
              const mine = myItemId ? itemById.get(myItemId) : undefined;
              return {
                id: row.id,
                otherName: row.is_support ? "SwapsCircle Support" : profile?.username || profile?.name || "SwapsCircle member",
                otherAvatarUrl: row.is_support ? null : (profile?.avatar_url ?? null),
                theirItemName: item?.name ?? null,
                theirItemImageUrl: item ? (itemPhotos(item)[0] ?? null) : null,
                myItemImageUrl: mine ? (itemPhotos(mine)[0] ?? null) : null,
                lastMessage: lastMessage.get(row.id) ?? null,
                updatedAt: isoOrNull(row.updated_at),
                status: row.status,
              };
            }),
          };
        },
      }),
    ),
  },
});
