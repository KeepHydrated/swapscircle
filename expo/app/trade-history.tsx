import { Image } from "expo-image";
import { router, Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { listMyCompletedTrades, type ListMyCompletedTradesOutput } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Trade = ListMyCompletedTradesOutput["trades"][number];
type Tab = "trades" | "reviews";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function day(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : `${MONTHS[time.getMonth()]} ${time.getDate()}, ${time.getFullYear()}`;
}

// The signed-in person's finished trades, split in two tabs: what was swapped, and what each person said about it.
export default function TradeHistoryScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const load = useCallback(async () => (await listMyCompletedTrades()).trades, []);
  const { state, reload } = useLoaded(load, Boolean(session));
  const [tab, setTab] = useState<Tab>("trades");
  const trades = session && state.status === "ready" ? state.data : [];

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
        data={trades}
        keyExtractor={(trade) => trade.id}
        ListHeaderComponent={
          trades.length > 0 ? (
            <View className="pb-stack pt-item">
              <SegmentedControl<Tab>
                options={[
                  { label: "Trades", value: "trades" },
                  { label: "Reviews", value: "reviews" },
                ]}
                value={tab}
                onChange={setTab}
              />
            </View>
          ) : undefined
        }
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (tab === "trades" ? <TradeRow trade={item} /> : <ReviewRow trade={item} />)}
      />
    </>
  );
}

function Separator() {
  return <View className="h-hairline bg-border" />;
}

// Their picture on the left, the date on the right at its vertical middle; the Reviews tab adds the name.
function Who({ trade, named }: { trade: Trade; named?: boolean }) {
  const date = day(trade.completedAt);
  return (
    <View className="flex-row items-center gap-item">
      <Avatar name={trade.otherName} url={trade.otherAvatarUrl} size={40} />
      {named ? (
        <Text className="flex-1 text-[17px] font-semibold leading-[22px] text-foreground" numberOfLines={1}>
          {trade.otherName}
        </Text>
      ) : (
        <View className="flex-1" />
      )}
      {date ? <Text testID="trade-date" className="text-[13px] leading-[18px] text-muted-foreground">{date}</Text> : null}
    </View>
  );
}

// Trades tab: only what was swapped.
function TradeRow({ trade }: { trade: Trade }) {
  return (
    <View testID="completed-trade" className="py-group">
      <Who trade={trade} />
      <View className="pt-margin">
        <Items label="You got" items={trade.theirItems} />
      </View>
      <View className="pt-group">
        <Items label="You gave" items={trade.myItems} />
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

// Reviews tab: only what each person said, with the items named in one quiet line.
function ReviewRow({ trade }: { trade: Trade }) {
  const names = (items: Trade["myItems"]) => items.map((item) => item.name).join(", ");
  const swap = [names(trade.theirItems), names(trade.myItems)].filter(Boolean).join(" for ");
  return (
    <View testID="trade-reviews" className="py-group">
      <Who trade={trade} named />
      {swap ? (
        <Text className="pt-stack text-[13px] leading-[18px] text-muted-foreground" numberOfLines={2}>
          {swap}
        </Text>
      ) : null}
      <View className="gap-item pt-margin">
        <Review label={`${trade.otherName}'s review`} review={trade.theirReview} />
        <Review label="Your review" review={trade.myReview} />
      </View>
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
