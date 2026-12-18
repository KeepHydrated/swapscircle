import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { ChatMessage, isoOrNull } from "@/lib/api-schemas/trade";

export const Route = createFileRoute("/api/public/conversations/$id/messages")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMessages",
        summary: "The messages of one of the signed-in person's trade chats, the newest first.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ messages: z.array(ChatMessage) }),
        handler: async ({ input, supabase, userId }) => {
          const conversation = await supabase
            .from("trade_conversations")
            .select("id")
            .eq("id", input.id)
            .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
            .maybeSingle();
          if (conversation.error) throw conversation.error;
          if (!conversation.data) throw apiError(404, "Conversation not found");
          const { data, error } = await supabase
            .from("trade_messages")
            .select("id, message, sender_id, created_at")
            .eq("conversation_id", input.id)
            .order("created_at", { ascending: false })
            .limit(200);
          if (error) throw error;
          return {
            messages: data.map((row) => ({
              id: row.id,
              text: row.message,
              mine: row.sender_id === userId,
              sentAt: isoOrNull(row.created_at),
            })),
          };
        },
      }),
      apiPost({
        name: "sendMessage",
        summary: "Sends a message in one of the signed-in person's trade chats.",
        input: z.object({ id: z.uuid(), text: z.string().trim().min(1).max(2000) }),
        output: ChatMessage,
        handler: async ({ input, supabase, userId }) => {
          const conversation = await supabase
            .from("trade_conversations")
            .select("id")
            .eq("id", input.id)
            .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
            .maybeSingle();
          if (conversation.error) throw conversation.error;
          if (!conversation.data) throw apiError(404, "Conversation not found");
          const { data, error } = await supabase
            .from("trade_messages")
            .insert({ conversation_id: input.id, sender_id: userId, message: input.text, image_urls: [] })
            .select("id, message, sender_id, created_at")
            .single();
          if (error) throw error;
          // Moves the chat to the top of both people's lists, as the website does.
          await supabase.from("trade_conversations").update({ updated_at: new Date().toISOString() }).eq("id", input.id);
          return { id: data.id, text: data.message, mine: true, sentAt: isoOrNull(data.created_at) };
        },
      }),
    ),
  },
});
