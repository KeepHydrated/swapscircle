import { Image } from "expo-image";
import { router, Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { SidePanel } from "@/components/app/SidePanel";
import { Items, Review, type Trade } from "@/components/app/TradeParts";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { listMyCompletedTrades } from "@/lib/api.gen";
import { isSampleTrade, SAMPLE_TRADES } from "@/lib/sample-trades";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

type Panel = { trade: Trade; view: "trades" | "reviews" };
import { useLoaded } from "@/lib/use-loaded";


const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function day(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : `${MONTHS[time.getMonth()]} ${time.getDate()}, ${time.getFullYear()}`;
}

// The signed-in person's finished trades, one short row each: a preview of the swap, then Trades and Reviews (each slides a panel in from the side, on this page) and Go to chat.
export default function TradeHistoryScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const load = useCallback(async () => (await listMyCompletedTrades()).trades, []);
  const { state, reload } = useLoaded(load, Boolean(session));
  const real = session && state.status === "ready" ? state.data : [];
  // The preview fills the list out with labelled samples after the real trades; the installed app shows only real ones.
  const trades = Platform.OS === "web" && session && state.status === "ready" ? [...real, ...SAMPLE_TRADES] : real;
  // The side panel keeps its last content while it slides away.
  const [panel, setPanel] = useState<Panel | null>(null);
  const [open, setOpen] = useState(false);
  const show = (trade: Trade, view: Panel["view"]) => {
    setPanel({ trade, view });
    setOpen(true);
  };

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
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        renderItem={({ item }) => <TradeRow trade={item} onOpen={(view) => show(item, view)} />}
      />
      <SidePanel open={open} title={panel?.view === "reviews" ? "Reviews" : "Trade"} onClose={() => setOpen(false)}>
        {!panel ? null : panel.view === "reviews" ? (
          <View testID="trade-sheet-reviews" className="gap-pause">
            <Review label="You got" review={panel.trade.theirReview} />
            <Review label="You gave" review={panel.trade.myReview} />
          </View>
        ) : (
          <View testID="trade-sheet-items" className="gap-pause">
            <Items label="You got" items={panel.trade.theirItems} />
            <Items label="You gave" items={panel.trade.myItems} />
          </View>
        )}
      </SidePanel>
    </>
  );
}

function Separator() {
  // A full pixel: the hairline was too faint to read as a divider between trades.
  return <View testID="trade-divider" className="h-[1px] bg-border" />;
}

function TradeRow({ trade, onOpen: open }: { trade: Trade; onOpen: (view: Panel["view"]) => void }) {
  const c = useThemeColors();
  const toast = useToast();
  const sample = isSampleTrade(trade.id);
  const noSample = () => toast.show({ message: "This is a sample trade, so there's nothing to open." });
  const date = day(trade.completedAt);
  const names = (items: Trade["myItems"]) => items.map((item) => item.name).join(", ");
  const swap = [names(trade.theirItems), names(trade.myItems)].filter(Boolean).join(" for ");
  // A backend saved before profiles could be opened sends no ID; the name then just isn't tappable.
  const userId = (trade as { otherUserId?: string }).otherUserId;
  const who = (
    <>
      <Avatar name={trade.otherName} url={trade.otherAvatarUrl} size={40} />
      <Text testID="trade-person" className="shrink text-[17px] font-semibold leading-[22px] text-foreground" numberOfLines={1}>
        {trade.otherName}
      </Text>
      {sample ? (
        <View testID="sample-badge" className="rounded-full bg-muted px-[8px] py-[2px]">
          <Text className="text-[12px] font-semibold leading-[16px] text-muted-foreground">Sample</Text>
        </View>
      ) : null}
    </>
  );
  const sides = [
    { key: "mine", label: "Your items", items: trade.myItems },
    { key: "theirs", label: "Their items", items: trade.theirItems },
  ].filter((side) => side.items.length > 0);
  return (
    <View testID={sample ? "sample-trade" : "completed-trade"} className="py-margin">
      {/* Their picture and name open their profile; the date sits on the right at the picture's vertical middle. */}
      <View className="flex-row items-center gap-item">
        {userId ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${trade.otherName}'s profile`}
            onPress={() => (sample ? noSample() : router.push({ pathname: "/user/[id]", params: { id: userId, name: trade.otherName, from: "trade history" } }))}
            className="min-h-[44px] flex-1 flex-row items-center gap-item active:opacity-60"
          >
            {who}
          </Pressable>
        ) : (
          <View className="flex-1 flex-row items-center gap-item">{who}</View>
        )}
        {date ? <Text testID="trade-date" className="text-[13px] leading-[18px] text-muted-foreground">{date}</Text> : null}
      </View>
      {/* A photo of your side and one of theirs, each with how many items that side traded at its bottom right;
          the actions get a row of their own underneath. */}
      <View className="pt-item">
        <View testID="trade-preview" accessibilityLabel={swap} className="flex-row items-center gap-margin pb-[6px]">
          {sides.map((side) => (
            <View key={side.key} testID={`trade-side-${side.key}`} accessibilityLabel={`${side.label}: ${side.items.length}`} style={{ width: 56, height: 56 }}>
              <Image
                source={side.items[0]?.imageUrl ? { uri: side.items[0].imageUrl } : undefined}
                contentFit="cover"
                style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: c.muted }}
              />
              <View
                className="absolute -bottom-[6px] -right-[6px] min-w-[22px] items-center justify-center rounded-full bg-primary px-[5px]"
                style={{ height: 22, borderWidth: 2, borderColor: c.background }}
              >
                <Text testID={`trade-count-${side.key}`} className="text-[12px] font-semibold leading-[16px] text-primary-foreground">
                  {side.items.length}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <View testID="trade-row" className="flex-row flex-wrap items-center gap-x-margin">
        <Action label="Trades" onPress={() => open("trades")} />
        <Action label="Reviews" onPress={() => open("reviews")} />
        <View className="ml-auto">
          <Action arrow label="Go to chat" onPress={() => (sample ? noSample() : router.push({ pathname: "/chat/[id]", params: { id: trade.id, name: trade.otherName } }))} />
        </View>
        </View>
      </View>
    </View>
  );
}

// `arrow` marks the one action that leaves this page.
function Action({ label, onPress, arrow }: { label: string; onPress: () => void; arrow?: boolean }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[44px] min-w-[44px] flex-row items-center gap-[4px] active:opacity-60"
    >
      <Text className="text-[15px] font-semibold leading-5 text-primary">{label}</Text>
      {arrow ? <SymbolView testID="chat-arrow" {...symbolProps("arrow.up.right")} size={14} tintColor={c.primary} /> : null}
    </Pressable>
  );
}
