import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { ChatMessage, isoOrNull, jpegBytes, photoOnlyText } from "@/lib/api-schemas/trade";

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
            .select("id, message, image_urls, sender_id, created_at")
            .eq("conversation_id", input.id)
            .order("created_at", { ascending: false })
            .limit(200);
          if (error) throw error;
          return {
            messages: data.map((row) => ({
              id: row.id,
              text: row.message,
              imageUrls: row.image_urls ?? [],
              mine: row.sender_id === userId,
              sentAt: isoOrNull(row.created_at),
            })),
          };
        },
      }),
      apiPost({
        name: "sendMessage",
        summary: "Sends a message, with text, photos or both, in one of the signed-in person's trade chats.",
        input: z.object({
          id: z.uuid(),
          text: z.string().trim().max(2000).optional(),
          // Base64 JPEGs, resized on the phone so the whole request stays under the API's 1 MB limit.
          photos: z.array(z.string().min(1).max(950_000)).max(3).optional(),
        }),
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
          const text = input.text ?? "";
          const photos = (input.photos ?? []).map(jpegBytes);
          if (!text && photos.length === 0) throw apiError(400, "A message needs text or a photo");
          const imageUrls: string[] = [];
          for (const [index, bytes] of photos.entries()) {
            if (!bytes) throw apiError(400, "Photos must be JPEG images");
            // The same bucket and per-person folder the website uploads chat photos to.
            const path = `${userId}/${Date.now()}-${index}.jpg`;
            const upload = await supabase.storage
              .from("message-attachments")
              .upload(path, bytes, { contentType: "image/jpeg" });
            if (upload.error) throw upload.error;
            imageUrls.push(supabase.storage.from("message-attachments").getPublicUrl(upload.data.path).data.publicUrl);
          }
          const { data, error } = await supabase
            .from("trade_messages")
            .insert({
              conversation_id: input.id,
              sender_id: userId,
              message: text || photoOnlyText(imageUrls.length),
              image_urls: imageUrls,
            })
            .select("id, message, image_urls, sender_id, created_at")
            .single();
          if (error) throw error;
          // Moves the chat to the top of both people's lists, as the website does.
          await supabase.from("trade_conversations").update({ updated_at: new Date().toISOString() }).eq("id", input.id);
          return {
            id: data.id,
            text: data.message,
            imageUrls: data.image_urls ?? [],
            mine: true,
            sentAt: isoOrNull(data.created_at),
          };
        },
      }),
    ),
  },
});
