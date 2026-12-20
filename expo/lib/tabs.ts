import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export type AppTab = {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
};

// The app's main places, in order. Both tab layouts map over this list.
export const tabs: AppTab[] = [
  { name: "index", title: "Browse", sf: { default: "square.grid.2x2", selected: "square.grid.2x2.fill" }, md: "grid_view", web: "grid_view" },
  { name: "likes", title: "Likes", sf: { default: "heart", selected: "heart.fill" }, md: "favorite", web: "favorite" },
  { name: "notifications", title: "Notifications", sf: { default: "bell", selected: "bell.fill" }, md: "notifications", web: "notifications" },
  { name: "messages", title: "Messages", sf: { default: "bubble.left", selected: "bubble.left.fill" }, md: "chat_bubble", web: "chat_bubble" },
  { name: "profile", title: "Profile", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];
