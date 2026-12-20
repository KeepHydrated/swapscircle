import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { ItemIntro } from "@/components/app/ItemIntro";
import { LikersPanel } from "@/components/app/LikersPanel";
import { HeaderActions } from "@/components/native";
import type { HeaderMenuItem } from "@/components/native/types";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ZoomTarget } from "@/components/ui/ZoomLink";
import { noteHidden } from "@/lib/hidden-store";
import { itemTrail } from "@/lib/item-trail";
import { noteLiked, shownLikeCount, useLiked } from "@/lib/liked-store";
import { ApiError, getItem, getItemLiked, hideItem, setItemLiked, suggestTrade, unhideItem, type GetItemOutput } from "@/lib/api.gen";
import { READABLE_WIDTH } from "@/lib/layout";
import { valueRange } from "@/lib/listing";
import { isBackendAvailable } from "@/lib/lovable-api";
import { useSession } from "@/lib/supabase-auth";
import { isSampleId, sampleDetail } from "@/lib/sample-matches";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

type State =
  | { status: "loading" }
  | { status: "ready"; item: GetItemOutput }
  | { status: "missing" | "failed" | "unavailable" };

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useThemeColors();
  const window = useWindowDimensions();
  const toast = useToast();
  const { session } = useSession();
  // The list this listing was opened from, fixed for the visit so swiping never reshuffles under the finger.
  const [ids] = useState(() => itemTrail(id));
  const [index, setIndex] = useState(() => Math.max(0, ids.indexOf(id)));
  const [loaded, setLoaded] = useState<Record<string, GetItemOutput>>({});
  // Each listing's page is exactly as tall as the screen, so it scrolls up and down on its own.
  const [height, setHeight] = useState(window.height);
  const currentId = ids[index] ?? id;
  // The listing the swipe came to rest on: the ones swiped away from go back to their top only then, out of sight.
  const [restingId, setRestingId] = useState(currentId);
  const item = loaded[currentId] ?? null;
  const liked = useLiked(currentId, item?.liked ?? false);
  // Read loosely: an older saved backend sends no count.
  const likes = shownLikeCount((item as { likeCount?: number } | undefined)?.likeCount, item?.liked ?? false, liked);
  // Your own listing's heart opens the people who liked it.
  const [likersFor, setLikersFor] = useState<string | null>(null);
  const [likersItem, setLikersItem] = useState(currentId);
  if (likersFor && likersFor !== likersItem) setLikersItem(likersFor);
  const onLoaded = useCallback((next: GetItemOutput) => setLoaded((all) => ({ ...all, [next.id]: next })), []);

  useEffect(() => {
    if (!session || !isBackendAvailable() || isSampleId(currentId)) return;
    let current = true;
    getItemLiked({ id: currentId })
      .then((result) => {
        if (current) noteLiked(currentId, result.liked);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [session, currentId]);

  const toggleLike = () => {
    if (!session) {
      router.push("/login");
      return;
    }
    const next = !liked;
    // The heart answers at once; a failed save puts it back.
    noteLiked(currentId, next);
    // A sample's heart fills in on this phone only: there is no listing to save the like on.
    if (isSampleId(currentId)) return;
    setItemLiked({ id: currentId, liked: next }).catch(() => noteLiked(currentId, !next));
  };

  // The menu's entries that need an account send a signed-out person to log in first.
  const signedIn = (then: () => void) => () => (session ? then() : router.push("/login"));
  const hide = (target: GetItemOutput) => {
    // Gone at once from every list, with a way back; a failed save puts it back.
    noteHidden(target.id, true);
    if (router.canGoBack()) router.back();
    else router.replace("/");
    hideItem({ itemId: target.id })
      .then((hidden) =>
        toast.show({
          message: "Item hidden",
          action: {
            label: "Undo",
            onPress: () => {
              noteHidden(target.id, false);
              unhideItem({ id: hidden.id }).catch(() => noteHidden(target.id, true));
            },
          },
        }),
      )
      .catch(() => {
        noteHidden(target.id, false);
        toast.show({ message: "The item wasn't hidden. Try again." });
      });
  };
  const sampleNote = (message: string) => () => toast.show({ message });
  const pickItems = (target: GetItemOutput) => router.push({ pathname: "/trade/[id]", params: { id: target.id, name: target.name } });
  const [trading, setTrading] = useState(false);
  // The check on a match offers your matching listing straight away and opens the chat.
  const tradeMatch = (target: GetItemOutput, mine: string) => {
    if (trading) return;
    setTrading(true);
    suggestTrade({ id: target.id, offeredItemIds: [mine] })
      .then((sent) => router.push({ pathname: "/chat/[id]", params: { id: sent.conversationId, name: sent.otherName } }))
      // If the direct offer can't be sent, they can still choose items themselves.
      .catch(() => pickItems(target))
      .finally(() => setTrading(false));
  };
  const menu = (target: GetItemOutput): HeaderMenuItem[] => {
    // A sample has the same menu, but there is nothing behind it to trade, share, hide or report.
    if (isSampleId(target.id)) {
      const nothing = (what: string) => sampleNote(`This is a sample match, so ${what}.`);
      return [
        { label: "Trade for another item", icon: "repeat", onPress: nothing("no trade was sent") },
        { label: "Share link", icon: "square.and.arrow.up", onPress: nothing("there is no link to share") },
        { label: "Don't show this item again", icon: "eye.slash", onPress: nothing("it can't be hidden") },
        { label: "Report item", icon: "flag", onPress: nothing("there is nothing to report") },
      ];
    }
    const share: HeaderMenuItem = {
      label: "Share link",
      icon: "square.and.arrow.up",
      onPress: () => void Share.share({ message: `${target.name} on SwapsCircle: ${target.webUrl}`, url: target.webUrl }),
    };
    // Your own listing can only be shared: nobody trades for, hides or reports their own.
    if (isMine(target)) return [share];
    return [
      // Only a match offers this: the arrows at the top already open the trade page for everything else.
      ...(isMatch(target)
        ? [
            {
              label: "Trade for another item",
              icon: "repeat",
              onPress: signedIn(() => router.push({ pathname: "/trade/[id]", params: { id: target.id, name: target.name } })),
            } as const,
          ]
        : []),
      share,
      { label: "Don't show this item again", icon: "eye.slash", onPress: signedIn(() => hide(target)) },
      {
        label: "Report item",
        icon: "flag",
        onPress: signedIn(() => router.push({ pathname: "/report/[id]", params: { id: target.id, name: target.name } })),
      },
    ];
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      {/* Always drawn for the listing in view, so a button never acts on the one swiped away from. */}
      <HeaderActions
        overPhoto
        actions={
          item
            ? [
                // Nobody can like their own listing: its heart shows the number and opens who liked it.
                ...(isMine(item)
                  ? [
                      {
                        icon: "heart",
                        label: `${likes} ${likes === 1 ? "like" : "likes"}, see who liked it`,
                        count: likes,
                        onPress: () => setLikersFor(item.id),
                      } as const,
                    ]
                  : [
                      // Left of the heart: the check on a match, the two arrows on anything else.
                      {
                        icon: matchId(item) ? "checkmark" : "repeat",
                        label: matchId(item) ? "Trade" : "Suggest a trade",
                        onPress: isSampleId(item.id)
                          ? sampleNote("This is a sample match, so no trade was sent.")
                          : signedIn(() => {
                              const mine = matchId(item);
                              if (mine) tradeMatch(item, mine);
                              else pickItems(item);
                            }),
                      } as const,
                      {
                        icon: liked ? "heart.fill" : "heart",
                        label: `${liked ? "Unlike" : "Like"}, ${likes} ${likes === 1 ? "like" : "likes"}`,
                        count: likes,
                        onPress: toggleLike,
                      } as const,
                    ]),
                { icon: "ellipsis.circle", label: "More", menu: menu(item) },
              ]
            : []
        }
      />
      <LikersPanel itemId={likersItem} open={likersFor !== null} onClose={() => setLikersFor(null)} />
      {/* First visit only: how to move between listings and how to keep one. */}
      {item ? <ItemIntro canSwipe={ids.length > 1} /> : null}
      {/* Sideways moves between listings; a listing's own photos change with a tap on the photo's left or right side. */}
      <FlatList
        data={ids}
        keyExtractor={(itemId) => itemId}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={index}
        getItemLayout={(_, i) => ({ length: window.width, offset: window.width * i, index: i })}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        scrollEventThrottle={16}
        onScroll={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / window.width);
          if (next >= 0 && next < ids.length) {
            setIndex(next);
            if (Math.abs(event.nativeEvent.contentOffset.x - next * window.width) < 1) setRestingId(ids[next]);
          }
        }}
        renderItem={({ item: itemId }) => <ItemPage id={itemId} width={window.width} height={height} hero={itemId === id} resting={itemId === restingId} onLoaded={onLoaded} />}
      />
    </View>
  );
}

// Read loosely: an older saved backend sends no `mine`.
const isMine = (item: GetItemOutput) => (item as { mine?: boolean }).mine === true;

// Read loosely: an older saved backend sends no `myItemId`.
const matchId = (item: GetItemOutput) => (item as { myItemId?: string | null }).myItemId ?? null;
const isMatch = (item: GetItemOutput) => matchId(item) !== null;

// One listing, a page of the sideways pager.
const ItemPage = memo(function ItemPage({
  id,
  width,
  height,
  hero,
  resting,
  onLoaded,
}: {
  id: string;
  width: number;
  height: number;
  /** The listing the card grew into: its photo is the zoom's target. */
  hero: boolean;
  /** Whether the sideways swipe has settled on this listing. */
  resting: boolean;
  onLoaded: (item: GetItemOutput) => void;
}) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  // Leaving the item for another page sends it back to the top, so returning starts at the photo.
  // It is reset on the way out and again on the way back: a hidden page can ignore the first.
  const scroller = useRef<ScrollViewInstance>(null);
  useFocusEffect(
    useCallback(() => {
      const top = () => scroller.current?.scrollTo({ y: 0, animated: false });
      top();
      return top;
    }, []),
  );
  // Swiping to another listing does the same, so swiping back also starts at the photo.
  useEffect(() => {
    if (!resting) scroller.current?.scrollTo({ y: 0, animated: false });
  }, [resting]);
  const photoWidth = Math.min(width, READABLE_WIDTH);
  const [state, setState] = useState<State>({ status: "loading" });
  const [photo, setPhoto] = useState(0);

  const load = useCallback(async () => {
    // A sample match's page is made up on the phone.
    if (isSampleId(id)) {
      const made = sampleDetail(id);
      setState(made ? { status: "ready", item: made } : { status: "missing" });
      if (made) onLoaded(made);
      return;
    }
    if (!isBackendAvailable()) {
      setState({ status: "unavailable" });
      return;
    }
    setState({ status: "loading" });
    try {
      const item = await getItem({ id });
      setState({ status: "ready", item });
      onLoaded(item);
    } catch (error) {
      const gone = error instanceof ApiError && (error.status === 404 || error.status === 400);
      setState({ status: gone ? "missing" : "failed" });
    }
  }, [id, onLoaded]);

  useEffect(() => {
    void load();
  }, [load]);

  const item = state.status === "ready" ? state.item : null;
  const value = item ? valueRange(item.priceMin, item.priceMax) : null;
  // A backend saved before the dollar sign was added sends ranges bare ("0-50").
  const wants = item
    ? [...item.wants, ...item.wantsConditions, ...item.wantsPriceRanges.map((range) => (range.startsWith("$") ? range : `$${range}`))]
    : [];
  const photos = item ? item.imageUrls : [];
  // Read loosely: an older saved backend sends no owner.
  const owner = item ? ((item as { owner?: ItemOwner | null }).owner ?? null) : null;
  // Read loosely: an older saved backend sends no matching item's name or photo.
  const match = item as { myItemId?: string | null; myItemName?: string | null; myItemImageUrl?: string | null } | null;
  const heroStyle = { width: photoWidth, height: photoWidth, alignSelf: "center" as const, backgroundColor: c.muted };
  const picture = (
    <>
      {photos.length > 0 ? (
        <Image
          source={{ uri: photos[photo] ?? photos[0] }}
          contentFit="cover"
          transition={150}
          accessibilityLabel={`Photo ${photo + 1} of ${photos.length}`}
          style={{ width: photoWidth, height: photoWidth }}
        />
      ) : state.status === "ready" ? (
        <View className="flex-1 items-center justify-center">
          <SymbolView {...symbolProps("photo")} size={40} tintColor={c.mutedForeground} />
        </View>
      ) : null}
      {photos.length > 1 ? (
        <View style={StyleSheet.absoluteFill} className="flex-row">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous photo"
            accessibilityState={{ disabled: photo === 0 }}
            onPress={() => setPhoto((current) => Math.max(0, current - 1))}
            className="flex-1"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next photo"
            accessibilityState={{ disabled: photo === photos.length - 1 }}
            onPress={() => setPhoto((current) => Math.min(photos.length - 1, current + 1))}
            className="flex-1"
          />
        </View>
      ) : null}
      {/* A match carries the listing of yours it fits, in the photo's bottom right corner, as on the cards. */}
      {match?.myItemId ? (
        <View
          pointerEvents="none"
          testID="matched-with"
          accessibilityLabel={`Matches your ${match.myItemName ?? "item"}`}
          style={{
            position: "absolute",
            right: 16,
            bottom: 16,
            width: 56,
            height: 56,
            borderRadius: 28,
            overflow: "hidden",
            borderWidth: 2,
            borderColor: c.background,
            backgroundColor: c.muted,
          }}
        >
          {match.myItemImageUrl ? (
            <Image source={{ uri: match.myItemImageUrl }} contentFit="cover" style={{ width: "100%", height: "100%" }} />
          ) : null}
        </View>
      ) : null}
    </>
  );

  return (
    <ScrollView
      ref={scroller}
      contentInsetAdjustmentBehavior="never"
      testID="item-scroll"
      style={{ width, height, backgroundColor: c.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + space.group }}
    >
      {hero ? <ZoomTarget style={heroStyle}>{picture}</ZoomTarget> : <View style={heroStyle}>{picture}</View>}

      {photos.length > 1 ? (
        <View className="flex-row justify-center gap-stack pt-item" accessibilityLabel={`Photo ${photo + 1} of ${photos.length}`}>
          {photos.map((url, index) => (
            <View
              key={`${index}-${url}`}
              className={index === photo ? "bg-primary" : "bg-border"}
              style={{ width: 6, height: 6, borderRadius: 3 }}
            />
          ))}
        </View>
      ) : null}

      <View style={{ width: "100%", maxWidth: READABLE_WIDTH, alignSelf: "center" }} className="px-margin pt-margin">
        {state.status === "loading" ? (
          <View className="gap-item">
            <View className="h-[28px] w-3/4 rounded-full bg-muted" />
            <View className="h-[18px] w-1/3 rounded-full bg-muted" />
            <View className="mt-item h-[14px] w-full rounded-full bg-muted" />
            <View className="h-[14px] w-5/6 rounded-full bg-muted" />
          </View>
        ) : null}

        {state.status === "missing" ? (
          <Message title="This listing is gone" body="Its owner took it down or it has been traded." />
        ) : null}
        {state.status === "unavailable" ? (
          <Message title="This listing isn't available here" body="It appears once the app is connected to SwapsCircle." />
        ) : null}
        {state.status === "failed" ? (
          <Message title="This listing didn't load" body="Check your connection and try again.">
            <Button onPress={() => void load()}>Try again</Button>
          </Message>
        ) : null}

        {item ? (
          <>
            {isSampleId(item.id) ? (
              <View testID="sample-badge" className="mb-stack self-start rounded-full bg-card px-[10px] py-[4px]">
                <Text className="text-[12px] font-semibold text-foreground">Sample</Text>
              </View>
            ) : null}
            <Text accessibilityRole="header" className="text-[28px] font-bold leading-[34px] text-foreground">
              {item.name}
            </Text>
            {value ? (
              <Text className="pt-inline text-[22px] leading-7 text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {value}
              </Text>
            ) : null}
            {item.category || item.subcategory ? (
              <Text className="pt-stack text-[15px] leading-5 text-muted-foreground">
                {[item.category, item.subcategory].filter(Boolean).join(" · ")}
              </Text>
            ) : null}
            {item.description ? (
              <Text className="pt-inset text-[17px] leading-[24px] text-foreground">{item.description}</Text>
            ) : null}

            {wants.length > 0 || item.wantsDescription ? (
              <View className="mt-group rounded-card bg-card p-inset">
                <View className="flex-row items-center gap-stack">
                  <SymbolView {...symbolProps("repeat")} size={20} tintColor={c.primary} />
                  <Text accessibilityRole="header" className="flex-1 text-[17px] font-semibold leading-[22px] text-foreground">
                    Wants in return
                  </Text>
                </View>
                {wants.length > 0 ? (
                  <View className="flex-row flex-wrap gap-stack pt-item">
                    {wants.map((want, index) => (
                      <View key={`${index}-${want}`} className="rounded-full bg-background px-3 py-[6px]">
                        <Text className="text-[15px] leading-5 text-foreground">{want}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {item.wantsDescription ? (
                  <Text className="pt-item text-[15px] leading-5 text-muted-foreground">{item.wantsDescription}</Text>
                ) : null}
              </View>
            ) : null}

            {owner ? <Owner owner={owner} mine={isMine(item)} sample={isSampleId(item.id)} /> : null}
          </>
        ) : null}
      </View>
    </ScrollView>
  );
});

type ItemOwner = NonNullable<GetItemOutput["owner"]>;

// Who listed it, under a thin line at the bottom like the website's listing page; a tap opens their profile.
function Owner({ owner, mine, sample }: { owner: ItemOwner; mine: boolean; sample: boolean }) {
  const toast = useToast();
  const c = useThemeColors();
  const standing = [
    owner.memberSince ? `Since ${owner.memberSince}` : null,
    `${owner.tradesCompleted} ${owner.tradesCompleted === 1 ? "trade" : "trades"} completed`,
  ]
    .filter(Boolean)
    .join(" · ");
  const body = (
    <>
      <Avatar name={owner.name} url={owner.avatarUrl} size={48} />
      <View className="flex-1 gap-[2px]">
        <Text className="text-[17px] font-semibold leading-[22px] text-foreground" numberOfLines={1}>
          {owner.name}
        </Text>
        <View className="flex-row items-center gap-inline">
          <SymbolView {...symbolProps("star.fill")} size={14} tintColor={c.primary} />
          <Text className="flex-1 text-[15px] leading-5 text-muted-foreground">
            {owner.rating === null ? "No reviews" : `${owner.rating.toFixed(1)} (${owner.reviewCount})`}
          </Text>
        </View>
        <Text className="text-[15px] leading-5 text-muted-foreground">{standing}</Text>
      </View>
    </>
  );
  return (
    <View className="mt-group border-t border-border pt-margin">
      <Pressable
        testID="item-owner"
        accessibilityRole="button"
        accessibilityLabel={mine ? "Your profile" : `${owner.name}'s profile`}
        onPress={() =>
          mine
            ? router.navigate("/profile")
            : sample
            ? toast.show({ message: "This is a sample match, so there's no profile to open." })
              : router.push({ pathname: "/user/[id]", params: { id: owner.userId, name: owner.name, from: "item" } })
        }
        className="min-h-[48px] flex-row items-start gap-item active:opacity-60"
      >
        {body}
        <View className="self-center">
          <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
        </View>
      </Pressable>
    </View>
  );
}

function Message({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <View className="items-center gap-stack py-group">
      <Text accessibilityRole="header" className="text-center text-[22px] font-bold leading-7 text-foreground">
        {title}
      </Text>
      <Text className="text-center text-[15px] leading-5 text-muted-foreground">{body}</Text>
      {children ? <View className="mt-item">{children}</View> : null}
    </View>
  );
}
