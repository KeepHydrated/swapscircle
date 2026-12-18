import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { getTradeDetails, type GetTradeDetailsOutput } from "@/lib/api.gen";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Item = GetTradeDetailsOutput["theirItems"][number];

// How far a trade has got, in the app's words; a status this build doesn't know shows nothing.
const STATUS: Partial<Record<string, string>> = {
  pending: "Waiting for both of you to accept",
  accepted: "Accepted",
  completed: "Trade completed",
  rejected: "Trade declined",
};

// What a trade chat is about: the items on each side, opened from the chat's trade button.
export function TradeDetails({ id }: { id: string }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const load = useCallback(() => getTradeDetails({ id }), [id]);
  const { state, reload } = useLoaded(load, true);

  if (state.status === "loading") {
    return (
      <View className="gap-margin p-inset">
        {Array.from({ length: 3 }, (_, i) => (
          <View key={i} className="flex-row items-center gap-item">
            <View className="h-[64px] w-[64px] rounded-[12px] bg-muted" />
            <View className="h-[14px] w-2/5 rounded-full bg-muted" />
          </View>
        ))}
      </View>
    );
  }
  if (state.status === "failed") {
    return (
      <Notice title="The trade details didn't load" body="Check your connection and try again.">
        <Button onPress={() => void reload()}>Try again</Button>
      </Notice>
    );
  }
  if (state.status !== "ready") {
    return <Notice title="Trade details aren't available here" body="They appear once the app is connected to SwapsCircle." />;
  }
  const { theirItems, myItems, status, otherName } = state.data;
  if (theirItems.length === 0 && myItems.length === 0) {
    return <Notice title="No items in this chat" body="Items appear here when a trade is suggested." />;
  }
  const label = status ? STATUS[status] : undefined;
  return (
    <ScrollView
      testID="trade-details"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: space.inset, paddingBottom: insets.bottom + space.inset, gap: space.margin }}
    >
      {label ? (
        <View className="flex-row items-center gap-item">
          <Text className="flex-1 text-[15px] leading-5 text-muted-foreground">{label}</Text>
          {/* A finished trade links to its place in the trade history, where its reviews are. */}
          {status === "completed" ? (
            <Pressable
              testID="trade-history-link"
              accessibilityRole="link"
              accessibilityLabel="Trade history"
              onPress={() => router.push("/trade-history")}
              className="min-h-[44px] min-w-[44px] flex-row items-center gap-[4px] active:opacity-60"
            >
              <Text className="text-[14px] font-semibold leading-5 text-primary">Trade history</Text>
              <SymbolView {...symbolProps("arrow.up.right")} size={14} tintColor={c.primary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <Side title={`${otherName}'s items`} items={theirItems} />
      <View className="h-hairline bg-border" />
      <Side title="Your items" items={myItems} />
    </ScrollView>
  );
}

function Side({ title, items }: { title: string; items: Item[] }) {
  const c = useThemeColors();
  return (
    <View className="gap-stack">
      <Text accessibilityRole="header" className="text-[17px] font-semibold leading-[22px] text-foreground">
        {title}
      </Text>
      {items.length === 0 ? (
        <Text className="text-[15px] leading-5 text-muted-foreground">None yet</Text>
      ) : (
        items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.name}
            onPress={() => router.push(`/item/${item.id}`)}
            className="min-h-[64px] flex-row items-center gap-item active:opacity-70"
          >
            <Image
              source={item.imageUrl ? { uri: item.imageUrl } : undefined}
              contentFit="cover"
              style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: c.muted }}
            />
            <Text numberOfLines={2} className="flex-1 text-[17px] leading-[22px] text-foreground">
              {item.name}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}
