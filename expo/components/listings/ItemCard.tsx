import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";

import { ZoomLink } from "@/components/ui/ZoomLink";
import type { ListItemsOutput } from "@/lib/api.gen";
import { useLiked } from "@/lib/liked-store";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, useAppColorScheme, useThemeColors } from "@/lib/theme";

export type Listing = ListItemsOutput["items"][number];

// One listing in the grid: its photo and its name, with a filled heart once the person liked it.
export function ItemCard({ item, width }: { item: Listing; width: number }) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const liked = useLiked(item.id, item.liked);
  return (
    <ZoomLink
      href={{ pathname: "/item/[id]", params: { id: item.id } }}
      style={{ width }}
      accessibilityLabel={liked ? `${item.name}, liked` : item.name}
    >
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
        {liked ? (
          <View
            testID="liked-heart"
            className="absolute right-[8px] top-[8px] h-[32px] w-[32px] items-center justify-center rounded-full bg-card"
          >
            <SymbolView {...symbolProps("heart.fill")} size={18} tintColor={c.destructive} />
          </View>
        ) : null}
      </View>
      <View className="gap-inline pt-stack">
        <Text className="text-[15px] font-semibold leading-5 text-foreground" numberOfLines={2}>
          {item.name}
        </Text>
      </View>
    </ZoomLink>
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
