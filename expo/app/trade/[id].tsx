import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { ApiError, getMyProfile, suggestTrade, type GetMyProfileOutput } from "@/lib/api.gen";
import { readable, useColumns } from "@/lib/layout";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type MyItem = GetMyProfileOutput["items"][number];

// Suggesting a trade: pick which of your own items to offer for the listing, then the trade chat opens.
export default function TradeScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const { columns, width } = useColumns(100);
  const load = useCallback(async () => (await getMyProfile()).items, []);
  const { state, reload } = useLoaded(load, Boolean(session));
  const [picked, setPicked] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const items: MyItem[] = session && state.status === "ready" ? state.data : [];

  const toggle = (itemId: string) => {
    setProblem(null);
    setPicked((current) => (current.includes(itemId) ? current.filter((other) => other !== itemId) : [...current, itemId]));
  };

  const send = async () => {
    if (picked.length === 0 || sending) return;
    setSending(true);
    setProblem(null);
    try {
      const trade = await suggestTrade({ id, offeredItemIds: picked });
      // The chat takes this screen's place, so Back returns to the listing.
      router.replace({ pathname: "/chat/[id]", params: { id: trade.conversationId, name: trade.otherName } });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setProblem(
        status === 404
          ? "This listing is no longer available."
          : status === 403
            ? "You can't trade for your own listing."
            : "Your trade suggestion wasn't sent. Check your connection and try again.",
      );
      setSending(false);
    }
  };

  const empty = loading ? undefined : !session ? (
    <Notice title="Log in to suggest a trade" body="Your items appear here once you are logged in.">
      <Button onPress={() => router.push("/login")}>Log in</Button>
    </Notice>
  ) : state.status === "failed" ? (
    <Notice title="Your items didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Trading isn't available here" body="It works once the app is connected to SwapsCircle." />
  ) : state.status === "loading" ? (
    <View className="flex-row flex-wrap" style={{ gap: space.item }}>
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={{ width }}>
          <View className="rounded-control bg-muted" style={{ width, height: width }} />
          <View className="mt-stack h-[14px] w-4/5 rounded-full bg-muted" />
        </View>
      ))}
    </View>
  ) : (
    <Notice title="You have nothing to offer yet" body="Post an item first, then come back to suggest a trade.">
      <Button onPress={() => router.push("/post")}>Post an item</Button>
    </Notice>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={screenHeader(c, "Suggest a trade")} />
      <FlatList
        key={columns}
        data={items}
        numColumns={columns}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        style={{ flex: 1 }}
        columnWrapperStyle={columns > 1 ? { gap: space.item } : undefined}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: space.group, gap: space.item, flexGrow: 1 }}
        ListHeaderComponent={
          items.length > 0 ? (
            <Text accessibilityRole="header" className="pb-stack pt-stack text-[22px] font-bold leading-7 text-foreground">
              {name ? `What would you offer for ${name}?` : "What would you offer?"}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={empty}
        renderItem={({ item }) => {
          const on = picked.includes(item.id);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={item.name}
              accessibilityState={{ checked: on }}
              onPress={() => toggle(item.id)}
              style={{ width }}
              className="active:opacity-80"
            >
              <View
                style={{
                  width,
                  height: width,
                  borderRadius: radius.control,
                  overflow: "hidden",
                  backgroundColor: c.muted,
                  borderWidth: on ? 3 : hairline,
                  borderColor: on ? c.primary : c.border,
                }}
              >
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} contentFit="cover" transition={200} style={{ flex: 1 }} />
                ) : (
                  <View className="flex-1 items-center justify-center">
                    <SymbolView {...symbolProps("photo")} size={28} tintColor={c.mutedForeground} />
                  </View>
                )}
                {on ? (
                  <View className="absolute right-[6px] top-[6px] h-[24px] w-[24px] items-center justify-center rounded-full bg-primary">
                    <SymbolView {...symbolProps("checkmark")} size={14} tintColor={c.primaryForeground} />
                  </View>
                ) : null}
              </View>
              <Text className="pt-stack text-[15px] font-semibold leading-5 text-foreground" numberOfLines={2}>
                {item.name}
              </Text>
            </Pressable>
          );
        }}
      />
      {items.length > 0 ? (
        <View
          style={{
            paddingHorizontal: space.margin,
            paddingTop: space.item,
            paddingBottom: insets.bottom + space.item,
            borderTopWidth: hairline,
            borderTopColor: c.border,
            backgroundColor: c.background,
          }}
        >
          <View style={readable} className="gap-stack">
            {problem ? (
              <Text accessibilityLiveRegion="polite" className="text-[15px] leading-5 text-destructive">
                {problem}
              </Text>
            ) : null}
            <Button
              disabled={picked.length === 0 || sending}
              accessibilityState={{ disabled: picked.length === 0 || sending }}
              className={picked.length === 0 || sending ? "opacity-50" : undefined}
              onPress={() => void send()}
            >
              {sending
                ? "Sending…"
                : picked.length === 0
                  ? "Pick an item to offer"
                  : `Suggest trade with ${picked.length} ${picked.length === 1 ? "item" : "items"}`}
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );
}
