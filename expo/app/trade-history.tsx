import { Image } from "expo-image";
import { router, Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { listMyCompletedTrades, type ListMyCompletedTradesOutput } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Trade = ListMyCompletedTradesOutput["trades"][number];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function day(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : `${MONTHS[time.getMonth()]} ${time.getDate()}, ${time.getFullYear()}`;
}

// The signed-in person's finished trades: each person's items with their review under them, a thin line between trades.
export default function TradeHistoryScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const load = useCallback(async () => (await listMyCompletedTrades()).trades, []);
  const { state, reload } = useLoaded(load, Boolean(session));

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Your trade history lives here" body="Log in to see the trades you've finished." />
  ) : state.status === "loading" ? (
    <View className="gap-margin pt-margin">
      {[0, 1].map((n) => (
        <View key={n} className="gap-stack">
          <View className="h-[16px] w-1/2 rounded-full bg-muted" />
          <View className="flex-row gap-item">
            <View className="h-[72px] w-[72px] rounded-[12px] bg-muted" />
            <View className="h-[72px] w-[72px] rounded-[12px] bg-muted" />
          </View>
        </View>
      ))}
    </View>
  ) : state.status === "failed" ? (
    <Notice title="Your trade history didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Trade history isn't available here" body="It appears once the app is connected to SwapsCircle." />
  ) : (
    <Notice title="No finished trades yet" body="A trade shows up here once you and the other person have both finalized it.">
      <Button onPress={() => router.push("/")}>Browse items</Button>
    </Notice>
  );

  return (
    <>
      <Stack.Screen options={screenHeader(c, "Trade history")} />
      <FlatList
        data={session && state.status === "ready" ? state.data : []}
        keyExtractor={(trade) => trade.id}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        renderItem={({ item }) => <TradeRow trade={item} />}
      />
    </>
  );
}

function Separator() {
  return <View className="h-hairline bg-border" />;
}

function TradeRow({ trade }: { trade: Trade }) {
  const date = day(trade.completedAt);
  return (
    <View testID="completed-trade" className="py-group">
      {/* Who the trade was with, their picture first. */}
      <View className="flex-row items-center gap-item">
        <Avatar name={trade.otherName} url={trade.otherAvatarUrl} size={40} />
        <View className="flex-1">
          <Text className="text-[17px] font-semibold leading-[22px] text-foreground" numberOfLines={1}>
            Trade with {trade.otherName}
          </Text>
          {date ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{date}</Text> : null}
        </View>
      </View>
      {/* Each side is one tight block, its review under its items, with a wider gap between the two sides. */}
      <View className="gap-stack pt-margin">
        <Items label="You got" items={trade.theirItems} />
        <Review label={`${trade.otherName}'s review`} review={trade.theirReview} />
      </View>
      <View className="gap-stack pt-group">
        <Items label="You gave" items={trade.myItems} />
        <Review label="Your review" review={trade.myReview} />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: "/chat/[id]", params: { id: trade.id, name: trade.otherName } })}
        className="mt-inset min-h-[44px] justify-center self-start active:opacity-60"
      >
        <Text className="text-[15px] font-semibold leading-5 text-primary">Open chat</Text>
      </Pressable>
    </View>
  );
}

function Items({ label, items }: { label: string; items: Trade["myItems"] }) {
  const c = useThemeColors();
  if (items.length === 0) return null;
  return (
    <View className="gap-stack">
      <Text className="text-[13px] font-semibold uppercase leading-[18px] tracking-wide text-muted-foreground">{label}</Text>
      {items.map((item) => (
        <View key={item.id} className="flex-row items-center gap-item">
          <Image
            source={item.imageUrl ? { uri: item.imageUrl } : undefined}
            contentFit="cover"
            style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: c.muted }}
          />
          <Text className="flex-1 text-[17px] leading-[22px] text-foreground" numberOfLines={2}>
            {item.name}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Review({ label, review }: { label: string; review: Trade["myReview"] }) {
  const c = useThemeColors();
  // A missing review says so, like the website, so nobody wonders whether it failed to load.
  if (!review) {
    return (
      <View className="gap-[2px]">
        <Text className="text-[13px] leading-[18px] text-muted-foreground">{label}</Text>
        <Text testID="no-review" className="text-[15px] italic leading-5 text-muted-foreground">
          No review yet
        </Text>
      </View>
    );
  }
  const stars = Math.max(0, Math.min(5, Math.round(review.rating)));
  return (
    <View className="gap-[2px]">
      <Text className="text-[13px] leading-[18px] text-muted-foreground">{label}</Text>
      <View accessibilityLabel={`${stars} out of 5 stars`} className="flex-row gap-[2px]">
        {Array.from({ length: 5 }, (_, i) => (
          <SymbolView key={i} {...symbolProps("star.fill")} size={15} tintColor={i < stars ? c.primary : c.border} />
        ))}
      </View>
      {review.comment ? <Text className="text-[15px] leading-5 text-foreground">{review.comment}</Text> : null}
    </View>
  );
}
