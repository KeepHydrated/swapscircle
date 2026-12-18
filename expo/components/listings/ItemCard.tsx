import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";

import { ZoomLink } from "@/components/ui/ZoomLink";
import type { ListItemsOutput } from "@/lib/api.gen";
import { valueRange, wantsLine } from "@/lib/listing";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, useAppColorScheme, useThemeColors } from "@/lib/theme";

export type Listing = ListItemsOutput["items"][number];

// One listing in the grid: its photo, its name and value, then what its owner wants back.
export function ItemCard({ item, width }: { item: Listing; width: number }) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const value = valueRange(item.priceMin, item.priceMax);
  const wants = wantsLine(item.wants);
  const label = [item.name, value, wants ? `wants ${wants}` : null].filter(Boolean).join(", ");
  return (
    <ZoomLink href={{ pathname: "/item/[id]", params: { id: item.id } }} style={{ width }} accessibilityLabel={label}>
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
      </View>
      <View className="gap-inline pt-stack">
        <Text className="text-[15px] font-semibold leading-5 text-foreground" numberOfLines={2}>
          {item.name}
        </Text>
        {value ? (
          <Text className="text-[15px] leading-5 text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {value}
          </Text>
        ) : null}
        {wants ? (
          <View className="flex-row items-center gap-inline">
            <SymbolView {...symbolProps("repeat")} size={14} tintColor={c.primary} />
            <Text className="flex-1 text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
              {wants}
            </Text>
          </View>
        ) : null}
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
