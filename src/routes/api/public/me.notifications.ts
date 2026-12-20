import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { AppNotification, notificationText, notificationTitle, opensChat, RETIRED_NOTIFICATIONS } from "@/lib/api-schemas/notification";
import { isoOrNull } from "@/lib/api-schemas/trade";

const isUuid = (value: string | null): value is string => z.uuid().safeParse(value).success;

export const Route = createFileRoute("/api/public/me/notifications")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyNotifications",
        summary: "The signed-in person's notifications, the newest first, with how many are unread.",
        output: z.object({ notifications: z.array(AppNotification), unread: z.number().int() }),
        handler: async ({ supabase, userId }) => {
          const found = await supabase
            .from("notifications")
            .select("id, action_taken, action_by, message, reference_id, status, created_at")
            .eq("user_id", userId)
            .not("action_taken", "in", `(${RETIRED_NOTIFICATIONS.join(",")})`)
            .order("created_at", { ascending: false })
            .limit(50);
          if (found.error) throw found.error;
          const rows = found.data;
          if (rows.length === 0) return { notifications: [], unread: 0 };

          const people = [...new Set(rows.map((row) => row.action_by).filter(isUuid))];
          const chats = [...new Set(rows.filter((row) => opensChat(row.action_taken)).map((row) => row.reference_id).filter(isUuid))];
          const [profiles, conversations] = await Promise.all([
            people.length > 0
              ? supabase.from("public_profiles").select("id, name, username, avatar_url").in("id", people)
              : Promise.resolve({ data: [], error: null }),
            // Only chats the person is part of come back, so a reference that is not one of theirs opens nothing.
            chats.length > 0
              ? supabase.from("trade_conversations").select("id").in("id", chats)
              : Promise.resolve({ data: [], error: null }),
          ]);
          if (profiles.error) throw profiles.error;
          if (conversations.error) throw conversations.error;
          const profileById = new Map(profiles.data.map((profile) => [profile.id, profile]));
          const chatIds = new Set(conversations.data.map((conversation) => conversation.id));

          const notifications = rows.map((row) => {
            const profile = isUuid(row.action_by) ? profileById.get(row.action_by) : undefined;
            return {
              id: row.id,
              title: notificationTitle(row.action_taken),
              text: notificationText(row.action_taken, row.message),
              read: row.status === "read",
              createdAt: isoOrNull(row.created_at),
              userId: profile?.id ?? null,
              userName: profile ? profile.username || profile.name || "SwapsCircle member" : null,
              userAvatarUrl: profile?.avatar_url ?? null,
              conversationId: opensChat(row.action_taken) && chatIds.has(row.reference_id) ? row.reference_id : null,
            };
          });
          return { notifications, unread: notifications.filter((entry) => !entry.read).length };
        },
      }),
      apiPost({
        name: "markMyNotificationsRead",
        summary: "Marks every one of the signed-in person's notifications as read.",
        output: z.object({ read: z.literal(true) }),
        handler: async ({ supabase, userId }) => {
          const { error } = await supabase.from("notifications").update({ status: "read" }).eq("user_id", userId).eq("status", "unread");
          if (error) throw error;
          return { read: true as const };
        },
      }),
    ),
  },
});
