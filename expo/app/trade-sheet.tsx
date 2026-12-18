import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";

import { Items, Review, type Trade } from "@/components/app/TradeParts";
import { listMyCompletedTrades } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { space, useThemeColors } from "@/lib/theme";
import { rememberedTrade } from "@/lib/trade-history-store";

// The sheet opened from a Trade history row: what was traded, or what each person said about it.
export default function TradeSheet() {
  const c = useThemeColors();
  const { id, view } = useLocalSearchParams<{ id: string; view?: string }>();
  const [trade, setTrade] = useState<Trade | undefined>(() => rememberedTrade(id));
  const [failed, setFailed] = useState(false);
  const reviews = view === "reviews";

  // Opened directly (a reload), nothing is remembered yet, so load it.
  useEffect(() => {
    if (trade) return;
    let live = true;
    listMyCompletedTrades()
      .then((result) => {
        if (!live) return;
        const found = result.trades.find((row) => row.id === id);
        if (found) setTrade(found);
        else setFailed(true);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [trade, id]);

  return (
    <>
      <Stack.Screen
        options={{
          ...screenHeader(c, reviews ? "Reviews" : "Trade"),
          headerBackVisible: false,
          headerLeft: () => null,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              // The web header has no side padding of its own.
              style={{ marginRight: Platform.OS === "web" ? space.margin : 0 }}
              className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-60">
              <Text className="text-[17px] font-semibold leading-[22px] text-primary">Done</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingTop: space.margin, paddingBottom: space.group }}
      >
        {!trade ? (
          failed ? (
            <Text className="text-[15px] leading-5 text-muted-foreground">This trade didn't load. Close this and try again.</Text>
          ) : (
            <View className="gap-stack">
              <View className="h-[16px] w-1/3 rounded-full bg-muted" />
              <View className="h-[56px] w-2/3 rounded-[12px] bg-muted" />
            </View>
          )
        ) : reviews ? (
          <View testID="trade-sheet-reviews" className="gap-margin">
            <Review label={`${trade.otherName}'s review`} review={trade.theirReview} />
            <Review label="Your review" review={trade.myReview} />
          </View>
        ) : (
          <View testID="trade-sheet-items" className="gap-group">
            <Items label="You got" items={trade.theirItems} />
            <Items label="You gave" items={trade.myItems} />
          </View>
        )}
      </ScrollView>
    </>
  );
}
