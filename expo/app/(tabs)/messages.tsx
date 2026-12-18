import { Image } from "expo-image";
import { router } from "expo-router";
import { useCallback } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/app/Avatar";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { ScreenTitle } from "@/components/app/ScreenTitle";
import { Button } from "@/components/ui/Button";
import { listConversations, type ListConversationsOutput } from "@/lib/api.gen";
import { useSession } from "@/lib/supabase-auth";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Conversation = ListConversationsOutput["conversations"][number];

export default function MessagesScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { session, loading } = useSession();
  const load = useCallback(async () => (await listConversations()).conversations, []);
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

  return (
    <FlatList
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
      ListHeaderComponent={<ScreenTitle>Messages</ScreenTitle>}
      ListEmptyComponent={empty}
    />
  );
}

function Separator() {
  return <View className="h-hairline bg-border" style={{ marginLeft: 48 + space.item }} />;
}

function Row({ conversation }: { conversation: Conversation }) {
  const preview = conversation.lastMessage ?? conversation.theirItemName ?? "No messages yet";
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
      {conversation.theirItemImageUrl ? (
        <Image
          source={{ uri: conversation.theirItemImageUrl }}
          contentFit="cover"
          transition={200}
          accessibilityLabel={conversation.theirItemName ?? "Their item"}
          style={{ width: 48, height: 48, borderRadius: 24 }}
        />
      ) : null}
    </Pressable>
  );
}
