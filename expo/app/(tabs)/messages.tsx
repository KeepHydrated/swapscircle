import { Image } from "expo-image";
import { router } from "expo-router";
import { useJumpToTop } from "@/lib/use-jump-to-top";
import { useCallback, useRef } from "react";
import { FlatList, Platform, Pressable, Text, View, type FlatListInstance } from "react-native";

import { Avatar } from "@/components/app/Avatar";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { listConversations, type ListConversationsOutput } from "@/lib/api.gen";
import { sampleConversations } from "@/lib/sample-chats";
import { useSession } from "@/lib/supabase-auth";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Conversation = ListConversationsOutput["conversations"][number];

export default function MessagesScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { session, loading } = useSession();
  // The preview adds labelled sample chats for trying the trade buttons: the request you can accept or reject first, the rest after the real ones. The installed app shows only real chats.
  const load = useCallback(async () => {
    const real = (await listConversations()).conversations;
    if (Platform.OS !== "web") return real;
    const [received, ...others] = sampleConversations();
    return [received, ...real, ...others];
  }, []);
  const { state, reload } = useLoaded(load, Boolean(session));

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Your trade chats live here" body="Log in to read and answer your messages." />
  ) : state.status === "loading" ? (
    <View className="gap-margin">
      {Array.from({ length: 5 }, (_, i) => (
        <View key={i} className="flex-row items-center gap-item">
          <View className="h-[48px] w-[48px] rounded-full bg-muted" />
          <View className="flex-1 gap-stack">
            <View className="h-[14px] w-2/5 rounded-full bg-muted" />
            <View className="h-[14px] w-4/5 rounded-full bg-muted" />
          </View>
        </View>
      ))}
    </View>
  ) : state.status === "failed" ? (
    <Notice title="Your messages didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Messages aren't available here" body="They appear once the app is connected to SwapsCircle." />
  ) : (
    <Notice title="No messages yet" body="A chat starts when you or someone else suggests a trade." />
  );

  // Tapping this page's icon in the bottom bar again puts the list back at the top at once.
  const list = useRef<FlatListInstance>(null);
  useJumpToTop(list);

  return (
    <FlatList
      ref={list}
      data={session && state.status === "ready" ? state.data : []}
      keyExtractor={(conversation) => conversation.id}
      renderItem={({ item }) => <Row conversation={item} />}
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

// 12/16/2026, the way the website dates a chat.
function shortDate(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : `${time.getMonth() + 1}/${time.getDate()}/${time.getFullYear()}`;
}

function Separator() {
  return <View className="h-hairline bg-border" style={{ marginLeft: 48 + space.item }} />;
}

function Row({ conversation }: { conversation: Conversation }) {
  const c = useThemeColors();
  const preview = conversation.lastMessage ?? conversation.theirItemName ?? "No messages yet";
  // Read loosely: an older saved backend sends no photo of your own item.
  const myItemImageUrl = (conversation as { myItemImageUrl?: string | null }).myItemImageUrl ?? null;
  const date = shortDate(conversation.updatedAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${conversation.otherName}. ${preview}`}
      onPress={() => router.push({ pathname: "/chat/[id]", params: { id: conversation.id, name: conversation.otherName } })}
      className="min-h-[72px] flex-row items-center gap-item py-item active:opacity-70"
    >
      <Avatar name={conversation.otherName} url={conversation.otherAvatarUrl} size={48} />
      <View className="flex-1">
        <Text className="text-[17px] font-semibold leading-[22px] text-foreground" numberOfLines={1}>
          {conversation.otherName}
        </Text>
        <Text className="text-[15px] leading-5 text-muted-foreground" numberOfLines={1}>
          {preview}
        </Text>
      </View>
      {/* As on the website: the date, then their item with your own as a small circle on its corner. */}
      <View className="items-end gap-inline">
        {date ? (
          <Text className="text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {date}
          </Text>
        ) : null}
        {conversation.theirItemImageUrl ? (
          <View style={{ width: 48, height: 48 }}>
            <Image
              source={{ uri: conversation.theirItemImageUrl }}
              contentFit="cover"
              transition={200}
              accessibilityLabel={conversation.theirItemName ?? "Their item"}
              style={{ width: 48, height: 48, borderRadius: 24 }}
            />
            {myItemImageUrl ? (
              <Image
                source={{ uri: myItemImageUrl }}
                contentFit="cover"
                transition={200}
                accessibilityLabel="Your item"
                testID="my-item-photo"
                style={{
                  position: "absolute",
                  right: -4,
                  bottom: -4,
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: c.background,
                }}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
