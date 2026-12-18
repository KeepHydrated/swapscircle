import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { TradeOffer, tradeOfferMessage, tradeOfferProblem, wantedItemIds } from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/items/$id/trade")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "suggestTrade",
        summary: "Offers the signed-in person's own items for a listing and opens the trade chat with its owner.",
        input: TradeOffer,
        output: z.object({ conversationId: z.uuid(), otherName: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const offeredIds = [...new Set(input.offeredItemIds)];
          const wantedIds = wantedItemIds(input);
          const extraIds = wantedIds.slice(1);
          const [target, offered, extras] = await Promise.all([
            supabase
              .from("items")
              .select("id, name, user_id")
              .eq("id", input.id)
              .eq("status", "published")
              .eq("is_hidden", false)
              .maybeSingle(),
            supabase
              .from("items")
              .select("id, name")
              .in("id", offeredIds)
              .eq("user_id", userId)
              .eq("status", "published"),
            extraIds.length > 0
              ? supabase
                  .from("items")
                  .select("id, name, user_id")
                  .in("id", extraIds)
                  .eq("status", "published")
                  .eq("is_hidden", false)
              : Promise.resolve({ data: [], error: null }),
          ]);
          if (target.error) throw target.error;
          if (offered.error) throw offered.error;
          if (extras.error) throw extras.error;
          const targetOwner = target.data?.user_id ?? null;
          const problem = tradeOfferProblem({
            viewerId: userId,
            targetOwnerId: target.data?.user_id ?? null,
            offeredIds,
            ownedIds: offered.data.map((item) => item.id),
            extraWantedIds: extraIds,
            ownerListedIds: extras.data.filter((item) => item.user_id === targetOwner).map((item) => item.id),
          });
          if (problem || !target.data) throw apiError(problem?.status ?? 404, problem?.message ?? "Item not found");
          const ownerId = target.data.user_id;

          const owner = await supabase.from("public_profiles").select("name, username").eq("id", ownerId).maybeSingle();
          if (owner.error) throw owner.error;
          const otherName = owner.data?.username || owner.data?.name || "SwapsCircle member";

          // A suggestion still waiting on this listing is reopened rather than sent twice.
          const waiting = await supabase
            .from("trade_conversations")
            .select("id")
            .eq("requester_id", userId)
            .eq("owner_item_id", input.id)
            .eq("status", "pending")
            .limit(1);
          if (waiting.error) throw waiting.error;
          const existing = waiting.data[0];
          if (existing) return { conversationId: existing.id, otherName };

          // The same rows the website's "Suggest trade" writes: the chat, then its first message.
          const created = await supabase
            .from("trade_conversations")
            .insert({
              requester_id: userId,
              owner_id: ownerId,
              requester_item_id: offeredIds[0] ?? null,
              requester_item_ids: offeredIds,
              owner_item_id: input.id,
              owner_item_ids: wantedIds,
              status: "pending",
            })
            .select("id")
            .single();
          if (created.error) throw created.error;
          const nameById = new Map(offered.data.map((item) => [item.id, item.name]));
          const names = offeredIds.map((id) => nameById.get(id) ?? "item");
          const message = await supabase.from("trade_messages").insert({
            conversation_id: created.data.id,
            sender_id: userId,
            message: tradeOfferMessage(names, [
              target.data.name,
              ...extraIds.map((id) => extras.data.find((item) => item.id === id)?.name ?? "item"),
            ]),
          });
          if (message.error) throw message.error;
          return { conversationId: created.data.id, otherName };
        },
      }),
    ),
  },
});
