import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { canCancelTrade, TRADE_CANCELLED_MESSAGE } from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/conversations/$id/cancel")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "cancelTradeRequest",
        summary: "Cancels a trade request the signed-in person sent, while it is still waiting for an answer.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid(), status: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const conversation = await supabase
            .from("trade_conversations")
            .select("id, requester_id, status, is_support")
            .eq("id", input.id)
            .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
            .maybeSingle();
          if (conversation.error) throw conversation.error;
          const row = conversation.data;
          if (!row) throw apiError(404, "Conversation not found");
          if (row.requester_id !== userId) throw apiError(403, "Only the person who sent a trade request can cancel it");
          if (
            !canCancelTrade({ viewerId: userId, requesterId: row.requester_id, status: row.status, isSupport: row.is_support })
          ) {
            throw apiError(409, "This trade request can no longer be cancelled");
          }
          // The status filter keeps a request answered a moment ago from being cancelled over.
          const updated = await supabase
            .from("trade_conversations")
            .update({
              status: "rejected",
              requester_accepted: false,
              owner_accepted: false,
              updated_at: new Date().toISOString(),
            })
            .eq("id", input.id)
            .eq("requester_id", userId)
            .eq("status", "pending")
            .select("id, status")
            .maybeSingle();
          if (updated.error) throw updated.error;
          if (!updated.data) throw apiError(409, "This trade request can no longer be cancelled");
          const note = await supabase
            .from("trade_messages")
            .insert({ conversation_id: input.id, sender_id: userId, message: TRADE_CANCELLED_MESSAGE });
          if (note.error) console.error("Trade cancelled, but its chat note was not saved", note.error.message);
          return { id: updated.data.id, status: updated.data.status ?? "rejected" };
        },
      }),
    ),
  },
});
