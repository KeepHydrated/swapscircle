import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import {
  TRADE_CANCELLED_MESSAGE,
  TRADE_DECLINED_MESSAGE,
  tradeAcceptance,
  TradeProgress,
} from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/conversations/$id/reject")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "rejectTrade",
        summary: "Rejects a waiting trade the signed-in person is part of, which closes the request for both people.",
        input: z.object({ id: z.uuid() }),
        output: TradeProgress,
        handler: async ({ input, supabase, userId }) => {
          const conversation = await supabase
            .from("trade_conversations")
            .select("id, requester_id, status, is_support, requester_accepted, owner_accepted")
            .eq("id", input.id)
            .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
            .maybeSingle();
          if (conversation.error) throw conversation.error;
          const row = conversation.data;
          if (!row) throw apiError(404, "Conversation not found");
          const iAmRequester = row.requester_id === userId;
          const acceptance = tradeAcceptance({
            viewerIsRequester: iAmRequester,
            requesterAccepted: row.requester_accepted,
            ownerAccepted: row.owner_accepted,
          });
          if (row.is_support || row.status !== "pending") throw apiError(409, "This trade can no longer be rejected");
          // The status filter keeps a trade completed a moment ago from being rejected over.
          const updated = await supabase
            .from("trade_conversations")
            .update({
              status: "rejected",
              requester_accepted: false,
              owner_accepted: false,
              updated_at: new Date().toISOString(),
            })
            .eq("id", input.id)
            .eq("status", "pending")
            .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
            .select("id")
            .maybeSingle();
          if (updated.error) throw updated.error;
          if (!updated.data) throw apiError(409, "This trade can no longer be rejected");
          const note = await supabase.from("trade_messages").insert({
            conversation_id: input.id,
            sender_id: userId,
            message: iAmRequester ? TRADE_CANCELLED_MESSAGE : TRADE_DECLINED_MESSAGE,
          });
          if (note.error) console.error("Trade rejected, but its chat note was not saved", note.error.message);
          return { id: input.id, status: "rejected", youAccepted: false, otherAccepted: false };
        },
      }),
    ),
  },
});
