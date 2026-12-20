import { z } from "zod/v4";

// One entry in a person's notifications list. `userId` is the person it is about and
// `conversationId` the chat it belongs to, when there is one, so the app knows what a tap opens.
export const AppNotification = z.object({
  id: z.uuid(),
  title: z.string(),
  text: z.string(),
  read: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }).nullable(),
  userId: z.uuid().nullable(),
  userName: z.string().nullable(),
  userAvatarUrl: z.string().nullable(),
  conversationId: z.uuid().nullable(),
});

// Friend requests were replaced by following, so their old entries are left out.
export const RETIRED_NOTIFICATIONS = ["friend", "friend_accepted"];

export function notificationTitle(kind: string): string {
  switch (kind) {
    case "match":
      return "New match";
    case "follower":
      return "New follower";
    case "message":
      return "New message";
    case "trade":
      return "Trade accepted";
    case "trade_completed":
      return "Trade completed";
    case "item_removed":
      return "Item removed";
    default:
      return "Notification";
  }
}

// A follow is stored with its title in front; the title is shown on its own line.
export const notificationText = (kind: string, message: string) =>
  kind === "follower" ? message.replace(/^New follower:\s*/, "") : message;

// Which kinds point at a chat through their reference.
export const opensChat = (kind: string) => kind === "trade" || kind === "trade_completed" || kind === "match";
