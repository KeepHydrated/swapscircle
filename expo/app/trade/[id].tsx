import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Notice } from "@/components/app/Notice";
import { TradeIntro } from "@/components/app/TradeIntro";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { ApiError, getMyProfile, listOwnerItems, suggestTrade } from "@/lib/api.gen";
import { DockedHeader, DockUnderBar } from "@/lib/docked";
import { readable, useColumns } from "@/lib/layout";
import { valueRange } from "@/lib/listing";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

// A listing on either side of the trade, as its tile shows it.
// Value and condition are read loosely: a backend saved before them sends neither for the other person's items.
type Choice = { id: string; name: string; imageUrl: string | null; condition?: string | null; priceMin?: number | null; priceMax?: number | null };
type Side = "theirs" | "mine";

// Suggesting a trade: pick which of your own items to offer first. The listing you came from is already picked
// among the other person's items, where you can add more of theirs; then the trade chat opens.
export default function TradeScreen() {
  const { id } = useLocalSearchParams<{ id: string; name?: string }>();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const { columns, width } = useColumns(150);
  const load = useCallback(async () => (await getMyProfile()).items, []);
  const { state, reload } = useLoaded(load, Boolean(session));
  const [picked, setPicked] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const items: Choice[] = session && state.status === "ready" ? state.data : [];
  // The other person's listings. When they don't load, the page offers for the one listing, as before.
  const loadTheirs = useCallback(async () => (await listOwnerItems({ id })).items, [id]);
  const theirsState = useLoaded(loadTheirs, Boolean(session)).state;
  const theirs: Choice[] | null = session && theirsState.status === "ready" && theirsState.data.length > 0 ? theirsState.data : null;
  const [wanted, setWanted] = useState<string[]>([id]);
  // Your items come first: picking what to offer is the one thing a suggestion needs.
  const [tab, setTab] = useState<Side>("mine");
  const side: Side = theirs ? tab : "mine";

  const toggle = (itemId: string) => {
    setProblem(null);
    setPicked((current) => (current.includes(itemId) ? current.filter((other) => other !== itemId) : [...current, itemId]));
  };

  const toggleWanted = (itemId: string) => {
    setProblem(null);
    setWanted((current) => (current.includes(itemId) ? current.filter((other) => other !== itemId) : [...current, itemId]));
  };

  const send = async () => {
    const first = wanted[0];
    if (picked.length === 0 || !first || sending) return;
    setSending(true);
    setProblem(null);
    try {
      const trade = await suggestTrade({
        id: first,
        offeredItemIds: picked,
        ...(wanted.length > 1 ? { wantedItemIds: wanted.slice(1) } : {}),
      });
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

  // What is picked on the side in view, in the order it was picked, shown beside the button like the website's pop-up.
  const chosenIds = side === "theirs" ? wanted : picked;
  const pool = side === "theirs" && theirs ? theirs : items;
  const chosen = chosenIds.flatMap((chosenId) => pool.filter((item) => item.id === chosenId));

  const blocked = picked.length === 0 || wanted.length === 0 || sending;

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
      <Stack.Screen options={screenHeader(c)} />
      <TradeIntro enabled={Boolean(session)} />
      <DockUnderBar>
      <FlatList
        key={columns}
        data={side === "theirs" && theirs ? theirs : items}
        numColumns={columns}
        ListHeaderComponent={
          theirs ? (
            // Stays put while the items scroll beneath it.
            <View testID="trade-sides" style={{ ...readable, backgroundColor: c.background, paddingTop: space.item }} className="w-full pb-stack">
              <SegmentedControl<Side>
                options={[
                  { label: `Your items (${picked.length})`, value: "mine" },
                  { label: `Their items (${wanted.length})`, value: "theirs" },
                ]}
                value={side}
                onChange={setTab}
              />
            </View>
          ) : undefined
        }
        stickyHeaderIndices={theirs ? [0] : undefined}
        StickyHeaderComponent={DockedHeader}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        style={{ flex: 1 }}
        columnWrapperStyle={columns > 1 ? { gap: space.item } : undefined}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingTop: theirs ? 0 : space.item, paddingBottom: space.group, gap: space.item, flexGrow: 1 }}
        ListEmptyComponent={empty}
        renderItem={({ item }) => {
          const on = (side === "theirs" ? wanted : picked).includes(item.id);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={item.name}
              accessibilityState={{ checked: on }}
              onPress={() => (side === "theirs" ? toggleWanted(item.id) : toggle(item.id))}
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
                  <View testID="picked" className="absolute right-[6px] top-[6px] h-[24px] w-[24px] items-center justify-center rounded-full bg-primary">
                    <SymbolView {...symbolProps("checkmark")} size={14} tintColor={c.primaryForeground} />
                  </View>
                ) : null}
              </View>
              <Text className="pt-stack text-[15px] font-semibold leading-5 text-foreground" numberOfLines={2}>
                {item.name}
              </Text>
              {valueRange(item.priceMin ?? null, item.priceMax ?? null) || item.condition ? (
                <Text testID="trade-item-facts" className="pt-[2px] text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
                  {[valueRange(item.priceMin ?? null, item.priceMax ?? null), item.condition].filter(Boolean).join(" · ")}
                </Text>
              ) : null}
            </Pressable>
          );
        }}
      />
      </DockUnderBar>
      {items.length > 0 || theirs ? (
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
            {chosen.length > 0 ? (
              <FlatList
                horizontal
                data={chosen}
                keyExtractor={(item) => item.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: space.stack, paddingTop: 6, paddingRight: 6 }}
                renderItem={({ item }) => (
                  <Pressable
                    testID="chosen"
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.name}`}
                    onPress={() => (side === "theirs" ? toggleWanted(item.id) : toggle(item.id))}
                    style={{ width: 44, height: 44 }}
                    className="active:opacity-70"
                  >
                    <View style={{ flex: 1, borderRadius: radius.control / 2, overflow: "hidden", backgroundColor: c.muted }}>
                      {item.imageUrl ? <Image source={{ uri: item.imageUrl }} contentFit="cover" style={{ flex: 1 }} /> : null}
                    </View>
                    <View className="absolute right-[-6px] top-[-6px] h-[18px] w-[18px] items-center justify-center rounded-full bg-foreground">
                      <SymbolView {...symbolProps("xmark")} size={10} tintColor={c.background} />
                    </View>
                  </Pressable>
                )}
              />
            ) : null}
            {side === "theirs" && wanted.length > 0 && picked.length === 0 ? (
              // Nothing of yours is picked yet: the button leads on to your own items.
              <Button onPress={() => setTab("mine")}>Next: your items</Button>
            ) : (
              <Button
                disabled={blocked}
                accessibilityState={{ disabled: blocked }}
                className={blocked ? "opacity-50" : undefined}
                onPress={() => void send()}
              >
                {sending
                  ? "Sending…"
                  : wanted.length === 0
                    ? "Pick an item you want"
                    : picked.length === 0
                      ? "Pick an item to offer"
                      : "Suggest trade"}
              </Button>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}
