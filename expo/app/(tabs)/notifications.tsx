import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef } from "react";
import { FlatList, Pressable, Text, View, type FlatListInstance } from "react-native";

import { Avatar } from "@/components/app/Avatar";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { listMyNotifications, markMyNotificationsRead, type ListMyNotificationsOutput } from "@/lib/api.gen";
import { sentLabel } from "@/lib/sent-label";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useJumpToTop } from "@/lib/use-jump-to-top";
import { setUnreadNotifications } from "@/lib/unread-notifications";
import { useLoaded } from "@/lib/use-loaded";

type Entry = ListMyNotificationsOutput["notifications"][number];

// What happened while the person was away: new followers and trade news, the newest first.
// New ones carry a dot on this visit and count as read from then on.
export default function NotificationsScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { session, loading } = useSession();
  const load = useCallback(async () => (await listMyNotifications()).notifications, []);
  const { state, reload } = useLoaded(load, Boolean(session));
  const entries = session && state.status === "ready" ? state.data : [];

  const hasUnread = entries.some((entry) => !entry.read);
  useEffect(() => {
    // A failed save just leaves the dots for the next visit.
    if (hasUnread) void markMyNotificationsRead().catch(() => {});
  }, [hasUnread]);
  // Opening the list is seeing them, so the number on the bell goes away.
  const seen = session && state.status === "ready";
  useEffect(() => {
    if (seen) setUnreadNotifications(0);
  }, [seen, entries]);

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Your notifications live here" body="Log in to see new followers and news about your trades." />
  ) : state.status === "loading" ? (
    <View className="gap-margin">
      {[0, 1, 2].map((n) => (
        <View key={n} className="flex-row items-center gap-item">
          <View className="h-[44px] w-[44px] rounded-full bg-muted" />
          <View className="flex-1 gap-stack">
            <View className="h-[16px] w-1/2 rounded-full bg-muted" />
            <View className="h-[14px] w-3/4 rounded-full bg-muted" />
          </View>
        </View>
      ))}
    </View>
  ) : state.status === "failed" ? (
    <Notice title="Your notifications didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Notifications aren't available here" body="They appear once the app is connected to SwapsCircle." />
  ) : (
    <Notice title="No notifications yet" body="New followers and news about your trades show up here.">
      <Button variant="tinted" onPress={() => router.navigate("/")}>
        Browse listings
      </Button>
    </Notice>
  );

  // Tapping this page's icon in the bottom bar again puts the list back at the top at once.
  const list = useRef<FlatListInstance>(null);
  useJumpToTop(list);

  return (
    <FlatList
      ref={list}
      data={entries}
      keyExtractor={(entry) => entry.id}
      renderItem={({ item }) => <Row entry={item} />}
      ItemSeparatorComponent={Separator}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{
        paddingHorizontal: space.inset,
        paddingTop: padding.top,
        paddingBottom: padding.bottom,
        flexGrow: 1,
      }}
      ListEmptyComponent={empty}
    />
  );
}

function Separator() {
  return <View className="h-[1px] bg-border" />;
}

function Row({ entry }: { entry: Entry }) {
  const c = useThemeColors();
  // A chat when the news is about a trade, otherwise the person it is about; some entries open nothing.
  const open = entry.conversationId
    ? () => router.push({ pathname: "/chat/[id]", params: { id: entry.conversationId ?? "", name: entry.userName ?? "" } })
    : entry.userId
      ? () => router.push({ pathname: "/user/[id]", params: { id: entry.userId ?? "" } })
      : undefined;
  const when = sentLabel(entry.createdAt);
  const body = (
    <>
      {entry.userName ? (
        <Avatar name={entry.userName} url={entry.userAvatarUrl} size={44} />
      ) : (
        <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-secondary">
          <SymbolView {...symbolProps("bell")} size={22} tintColor={c.mutedForeground} />
        </View>
      )}
      <View className="flex-1 gap-[2px]">
        <Text className="text-[17px] font-semibold leading-[22px] text-foreground">{entry.title}</Text>
        <Text className="text-[15px] leading-5 text-muted-foreground">{entry.text}</Text>
        {when ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{when}</Text> : null}
      </View>
      {entry.read ? null : <View testID="unread-dot" accessibilityLabel="New" className="h-[10px] w-[10px] rounded-full bg-primary" />}
      {open ? <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} /> : null}
    </>
  );
  return open ? (
    <Pressable
      testID="notification"
      accessibilityRole="button"
      accessibilityLabel={`${entry.title}. ${entry.text}`}
      onPress={open}
      className="min-h-[44px] flex-row items-center gap-item py-margin active:opacity-60"
    >
      {body}
    </Pressable>
  ) : (
    <View testID="notification" className="min-h-[44px] flex-row items-center gap-item py-margin">
      {body}
    </View>
  );
}
