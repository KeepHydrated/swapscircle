import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { isFromSupport, SUPPORT_GREETING, SUPPORT_MESSAGE_MAX, SUPPORT_PHOTOS_MAX, SupportMessage } from "@/lib/api-schemas/support";
import { isoOrNull, jpegBytes, photoOnlyText } from "@/lib/api-schemas/trade";

type Row = { id: string; message: string; image_urls: string[] | null; sender_type: string; created_at: string };
const toMessage = (row: Row) => ({
  id: row.id,
  text: row.message,
  imageUrls: row.image_urls ?? [],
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
            .select("id, message, image_urls, sender_type, created_at")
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
        input: z.object({
          text: z.string().trim().max(SUPPORT_MESSAGE_MAX).optional(),
          // Base64 JPEGs, resized on the phone so the whole request stays under the API's 1 MB limit.
          photos: z.array(z.string().min(1).max(950_000)).max(SUPPORT_PHOTOS_MAX).optional(),
        }),
        output: SupportMessage,
        handler: async ({ input, supabase, userId }) => {
          const text = input.text ?? "";
          const photos = (input.photos ?? []).map(jpegBytes);
          if (!text && photos.length === 0) throw apiError(400, "A message needs text or a photo");
          if (photos.some((bytes) => !bytes)) throw apiError(400, "Photos must be JPEG images");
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
          const imageUrls: string[] = [];
          for (const [index, bytes] of photos.entries()) {
            if (!bytes) continue;
            // The same bucket and per-person folder trade chat photos go to.
            const path = `${userId}/support-${Date.now()}-${index}.jpg`;
            const upload = await supabase.storage.from("message-attachments").upload(path, bytes, { contentType: "image/jpeg" });
            if (upload.error) throw upload.error;
            imageUrls.push(supabase.storage.from("message-attachments").getPublicUrl(upload.data.path).data.publicUrl);
          }
          const { data, error } = await supabase
            .from("support_messages")
            .insert({
              conversation_id: chatId,
              user_id: userId,
              message: text || photoOnlyText(imageUrls.length),
              image_urls: imageUrls,
              sender_type: "user",
            })
            .select("id, message, image_urls, sender_type, created_at")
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
