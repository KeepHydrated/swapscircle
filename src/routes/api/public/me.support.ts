import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { isFromSupport, SUPPORT_GREETING, SUPPORT_MESSAGE_MAX, SupportMessage } from "@/lib/api-schemas/support";
import { isoOrNull } from "@/lib/api-schemas/trade";

type Row = { id: string; message: string; sender_type: string; created_at: string };
const toMessage = (row: Row) => ({
  id: row.id,
  text: row.message,
  fromSupport: isFromSupport(row.sender_type),
  sentAt: isoOrNull(row.created_at),
});

export const Route = createFileRoute("/api/public/me/support")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listSupportMessages",
        summary: "The signed-in person's chat with customer service, the newest message first.",
        output: z.object({ messages: z.array(SupportMessage) }),
        handler: async ({ supabase, userId }) => {
          // The same chat the website's support popup uses: the person's oldest one.
          const chat = await supabase
            .from("support_conversations")
            .select("id")
            .eq("user_id", userId)
            .order("created_at", { ascending: true })
            .limit(1);
          if (chat.error) throw chat.error;
          const chatId = chat.data[0]?.id;
          if (!chatId) return { messages: [] };
          const { data, error } = await supabase
            .from("support_messages")
            .select("id, message, sender_type, created_at")
            .eq("conversation_id", chatId)
            .order("created_at", { ascending: false })
            .limit(200);
          if (error) throw error;
          return { messages: data.map(toMessage) };
        },
      }),
      apiPost({
        name: "sendSupportMessage",
        summary: "Sends a message from the signed-in person to customer service, starting their support chat when there is none.",
        input: z.object({ text: z.string().trim().min(1).max(SUPPORT_MESSAGE_MAX) }),
        output: SupportMessage,
        handler: async ({ input, supabase, userId }) => {
          const chat = await supabase
            .from("support_conversations")
            .select("id")
            .eq("user_id", userId)
            .order("created_at", { ascending: true })
            .limit(1);
          if (chat.error) throw chat.error;
          let chatId = chat.data[0]?.id;
          if (!chatId) {
            const created = await supabase
              .from("support_conversations")
              .insert({ user_id: userId, status: "open" })
              .select("id")
              .single();
            if (created.error) throw created.error;
            chatId = created.data.id;
            const greeting = await supabase
              .from("support_messages")
              .insert({ conversation_id: chatId, user_id: userId, message: SUPPORT_GREETING, sender_type: "support" });
            if (greeting.error) throw greeting.error;
          }
          const { data, error } = await supabase
            .from("support_messages")
            .insert({ conversation_id: chatId, user_id: userId, message: input.text, sender_type: "user" })
            .select("id, message, sender_type, created_at")
            .single();
          if (error) throw error;
          // Moves the chat up the staff list, as the website does; staff-only rules may leave this without effect.
          const now = new Date().toISOString();
          await supabase.from("support_conversations").update({ last_message_at: now, updated_at: now }).eq("id", chatId);
          return toMessage(data);
        },
      }),
    ),
  },
});
