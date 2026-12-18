import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { router } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { useToast } from "@/components/ui/Toast";
import { ZoomLink } from "@/components/ui/ZoomLink";
import { setItemLiked, suggestTrade, type ListItemsOutput } from "@/lib/api.gen";
import { setItemTrail } from "@/lib/item-trail";
import { noteLiked, shownLikeCount, useLiked } from "@/lib/liked-store";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, useAppColorScheme, useThemeColors } from "@/lib/theme";

// Any list's listing; Browse and Matches also name the listing of yours it matches, read loosely below.
export type Listing = Omit<ListItemsOutput["items"][number], "myItemId" | "myItemName" | "myItemImageUrl">;

// One listing in the grid: its photo and its name, with a heart that is always there and fills in once liked,
// except on the signed-in person's own listings.
// `onEdit` turns the card into an Edit button, for the owner's own listings.
// `trail` names the list the card sits in, so the listing's page can swipe on to its neighbours.
export function ItemCard({
  item,
  width,
  onEdit,
  trail,
  sample = false,
}: {
  item: Listing;
  width: number;
  onEdit?: () => void;
  trail?: () => string[];
  /** An example, not a real listing: it says so, and it can't be opened or liked, and its match button sends nothing. */
  sample?: boolean;
}) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  // Read loosely: an older saved backend sends no `mine`.
  const mine = (item as { mine?: boolean }).mine === true;
  const liked = useLiked(item.id, item.liked) && !mine;
  // Read loosely: an older saved backend sends no count.
  const likes = shownLikeCount((item as { likeCount?: number }).likeCount, item.liked && !mine, liked);
  const { session } = useSession();
  const toggleLike = () => {
    if (!session) {
      router.push("/login");
      return;
    }
    const next = !liked;
    // The heart answers at once; a failed save puts it back.
    noteLiked(item.id, next);
    setItemLiked({ id: item.id, liked: next }).catch(() => noteLiked(item.id, !next));
  };
  // A match carries the listing of yours it fits: the check offers that one straight away.
  // Any other listing gets the two arrows, which open the page for choosing what to offer.
  const match = item as { myItemId?: string | null; myItemName?: string | null; myItemImageUrl?: string | null };
  const matchedWith = match.myItemId ?? undefined;
  // With a mouse the trade button appears while the pointer is over the card. A phone has no hover, so there it stays.
  const canHover = Platform.OS === "web";
  const [hovered, setHovered] = useState(false);
  const hover = canHover ? { onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) } : {};
  const [trading, setTrading] = useState(false);
  const pickItems = () => router.push({ pathname: "/trade/[id]", params: { id: item.id, name: item.name } });
  const toast = useToast();
  const trade = () => {
    // A sample shows the match button, but there is nobody to send a trade to.
    if (sample) {
      toast.show({ message: "This is a sample match, so no trade was sent." });
      return;
    }
    if (!session) {
      router.push("/login");
      return;
    }
    if (!matchedWith) {
      pickItems();
      return;
    }
    if (trading) return;
    setTrading(true);
    suggestTrade({ id: item.id, offeredItemIds: [matchedWith] })
      .then((sent) => router.push({ pathname: "/chat/[id]", params: { id: sent.conversationId, name: sent.otherName } }))
      // If the direct offer can't be sent, they can still choose items themselves.
      .catch(pickItems)
      .finally(() => setTrading(false));
  };
  const content = (
    <>
      <View
        style={{
          width,
          height: width,
          borderRadius: radius.control,
          overflow: "hidden",
          backgroundColor: c.muted,
          borderWidth: hairline,
          borderColor: dark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.1)",
        }}
      >
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} contentFit="cover" transition={200} style={{ flex: 1 }} />
        ) : (
          <View className="flex-1 items-center justify-center">
            <SymbolView {...symbolProps("photo")} size={28} tintColor={c.mutedForeground} />
          </View>
        )}
        {/* A match carries the listing of yours it fits, in the bottom right corner. */}
        {matchedWith ? (
          <View
            pointerEvents="none"
            testID="matched-with"
            accessibilityLabel={`Matches your ${match.myItemName ?? "item"}`}
            style={{
              position: "absolute",
              right: 8,
              bottom: 8,
              width: 40,
              height: 40,
              borderRadius: 20,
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
        {sample ? (
          <View pointerEvents="none" testID="sample-badge" className="absolute bottom-[8px] left-[8px] rounded-full bg-card px-[10px] py-[4px]">
            <Text className="text-[12px] font-semibold text-foreground">Sample</Text>
          </View>
        ) : null}
        {/* A phone has no hover, so while editing every photo is dimmed and says what a tap does. */}
        {onEdit ? (
          <View
            pointerEvents="none"
            testID="edit-item"
            style={StyleSheet.absoluteFill}
            className="items-center justify-center bg-black/40"
          >
            <Text className="text-[17px] font-semibold text-white">Edit</Text>
          </View>
        ) : null}
      </View>
      <View className="gap-inline pt-stack">
        <Text className="text-[15px] font-semibold leading-5 text-foreground" numberOfLines={2}>
          {item.name}
        </Text>
      </View>
    </>
  );
  return (
    <View style={{ width }} {...hover}
      // Seen before the tap reaches the link, with a finger or a mouse, and never claims the touch.
      onStartShouldSetResponderCapture={() => {
        if (trail) setItemTrail(trail());
        return false;
      }}
    >
    {sample ? (
      <View accessible accessibilityLabel={`Sample: ${item.name}`} style={{ width }}>
        {content}
      </View>
    ) : onEdit ? (
      // While editing, the whole card opens the item for editing.
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${item.name}`}
        testID="edit-item-card"
        onPress={onEdit}
        style={{ width }}
        className="active:opacity-80"
      >
        {content}
      </Pressable>
    ) : (
      <ZoomLink
        href={{ pathname: "/item/[id]", params: { id: item.id } }}
        style={{ width }}
        accessibilityLabel={liked ? `${item.name}, liked` : item.name}
      >
        {content}
      </ZoomLink>
    )}
      {/* Beside the link, not inside it, so a tap on the heart never opens the listing. Your own listings have none. */}
      {mine || sample ? null : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${liked ? "Unlike" : "Like"} ${item.name}, ${likes} ${likes === 1 ? "like" : "likes"}`}
        accessibilityState={{ selected: liked }}
        testID={liked ? "liked-heart" : "like-heart"}
        onPress={toggleLike}
        className="absolute right-[2px] top-[2px] min-h-[44px] min-w-[44px] items-center justify-center px-[6px] active:opacity-70"
      >
        {/* A pill wide enough for the heart and its count. */}
        <View className="h-[32px] flex-row items-center justify-center gap-[4px] rounded-full bg-card px-[8px]">
          {/* Keyed so the icon remounts: swapped in place, the filled glyph stays blank in Quick view. */}
          <SymbolView
            key={liked ? "on" : "off"}
            {...symbolProps(liked ? "heart.fill" : "heart")}
            size={18}
            tintColor={liked ? c.destructive : c.foreground}
          />
          <Text testID="like-count" className="text-[13px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {likes}
          </Text>
        </View>
      </Pressable>
      )}
      {/* Under the heart: the check on a match, the two arrows on anything else. */}
      {mine || onEdit || (canHover && !hovered) ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={matchedWith ? `Trade for ${item.name}` : `Suggest a trade for ${item.name}`}
          testID={matchedWith ? "trade-match" : "trade-suggest"}
          disabled={trading}
          onPress={trade}
          className="absolute right-[2px] top-[40px] h-[44px] w-[44px] items-center justify-center active:opacity-70"
        >
          <View className="h-[32px] w-[32px] items-center justify-center rounded-full bg-card">
            <SymbolView {...symbolProps(matchedWith ? "checkmark" : "repeat")} size={18} tintColor={c.primary} />
          </View>
        </Pressable>
      )}
    </View>
  );
}

// The shape of a card while listings load.
export function ItemCardSkeleton({ width }: { width: number }) {
  return (
    <View style={{ width }}>
      <View className="rounded-control bg-muted" style={{ width, height: width }} />
      <View className="mt-stack h-[14px] w-4/5 rounded-full bg-muted" />
      <View className="mt-stack h-[14px] w-2/5 rounded-full bg-muted" />
    </View>
  );
}
