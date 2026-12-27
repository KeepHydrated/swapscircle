import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import {
  canRespondToTrade,
  TRADE_ACCEPTED_MESSAGE,
  TRADE_COMPLETED_MESSAGE,
  tradeAcceptance,
  TradeProgress,
} from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/conversations/$id/accept")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "acceptTrade",
        summary:
          "Accepts a waiting trade for the signed-in person. The trade completes when the other person has accepted too.",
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
          if (
            !canRespondToTrade({
              status: row.status,
              isSupport: row.is_support,
              viewerIsRequester: iAmRequester,
              ...acceptance,
            })
          ) {
            throw apiError(409, "This trade can't be accepted right now");
          }
          const now = new Date().toISOString();
          // The status filter keeps a trade rejected or cancelled a moment ago from being accepted over.
          const pending = supabase.from("trade_conversations");
          const accepted = await (iAmRequester
            ? pending.update({ requester_accepted: true, updated_at: now }).eq("requester_id", userId)
            : pending.update({ owner_accepted: true, updated_at: now }).eq("owner_id", userId)
          )
            .eq("id", input.id)
            .eq("status", "pending")
            .select("id, requester_accepted, owner_accepted")
            .maybeSingle();
          if (accepted.error) throw accepted.error;
          if (!accepted.data) throw apiError(409, "This trade can't be accepted right now");
          const both = Boolean(accepted.data.requester_accepted) && Boolean(accepted.data.owner_accepted);
          let status = "pending";
          if (both) {
            // Both people have accepted: the trade is done. Only the call that flips it sends the notices.
            const completed = await supabase
              .from("trade_conversations")
              .update({ status: "completed", completed_at: now, updated_at: now })
              .eq("id", input.id)
              .eq("status", "pending")
              .eq("requester_accepted", true)
              .eq("owner_accepted", true)
              .select("id")
              .maybeSingle();
            if (completed.error) throw completed.error;
            status = "completed";
            if (completed.data) {
              const notice = await supabase.rpc("create_trade_completed_notifications", { p_conversation_id: input.id });
              if (notice.error) console.error("Trade completed, but its notifications were not sent", notice.error.message);
            }
          } else {
            const notice = await supabase.rpc("create_trade_accepted_notification", { p_conversation_id: input.id });
            if (notice.error) console.error("Trade accepted, but its notification was not sent", notice.error.message);
          }
          const note = await supabase.from("trade_messages").insert({
            conversation_id: input.id,
            sender_id: userId,
            message: both ? TRADE_COMPLETED_MESSAGE : TRADE_ACCEPTED_MESSAGE,
          });
          if (note.error) console.error("Trade accepted, but its chat note was not saved", note.error.message);
          return { id: input.id, status, youAccepted: true, otherAccepted: both };
        },
      }),
    ),
  },
});
