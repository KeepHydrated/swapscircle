import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import {
  ACCEPTANCE_TAKEN_BACK_MESSAGE,
  canTakeBackAcceptance,
  tradeAcceptance,
  TradeProgress,
} from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/conversations/$id/take-back")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "takeBackTradeAcceptance",
        summary: "Takes back the signed-in person's acceptance while the trade still waits on the other person.",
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
          if (row.is_support || !canTakeBackAcceptance({ status: row.status, ...acceptance })) {
            throw apiError(409, "It's too late to take this back");
          }
          const now = new Date().toISOString();
          // The filters keep it from undoing a trade the other person accepted, and so completed, a moment ago.
          const pending = supabase.from("trade_conversations");
          const updated = await (iAmRequester
            ? pending
                .update({ requester_accepted: false, updated_at: now })
                .eq("requester_id", userId)
                .eq("requester_accepted", true)
                .not("owner_accepted", "is", true)
            : pending
                .update({ owner_accepted: false, updated_at: now })
                .eq("owner_id", userId)
                .eq("owner_accepted", true)
                .not("requester_accepted", "is", true)
          )
            .eq("id", input.id)
            .eq("status", "pending")
            .select("id")
            .maybeSingle();
          if (updated.error) throw updated.error;
          if (!updated.data) throw apiError(409, "It's too late to take this back");
          const note = await supabase
            .from("trade_messages")
            .insert({ conversation_id: input.id, sender_id: userId, message: ACCEPTANCE_TAKEN_BACK_MESSAGE });
          if (note.error) console.error("Acceptance taken back, but its chat note was not saved", note.error.message);
          return { id: input.id, status: "pending", youAccepted: false, otherAccepted: false };
        },
      }),
    ),
  },
});
