import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";

import type { ListMyCompletedTradesOutput } from "@/lib/api.gen";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export type Trade = ListMyCompletedTradesOutput["trades"][number];

// One side of a finished trade: a small label, then each item's photo and name.
export function Items({ label, items }: { label: string; items: Trade["myItems"] }) {
  const c = useThemeColors();
  if (items.length === 0) return null;
  return (
    <View className="gap-item">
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

// What one person said about a finished trade.
export function Review({ label, review }: { label: string; review: Trade["myReview"] }) {
  const c = useThemeColors();
  // A missing review says so, like the website, so nobody wonders whether it failed to load.
  if (!review) {
    return (
      <View className="gap-item">
        <Text className="text-[13px] font-semibold uppercase leading-[18px] tracking-wide text-muted-foreground">{label}</Text>
        <Text testID="no-review" className="text-[17px] italic leading-[22px] text-muted-foreground">
          No review yet
        </Text>
      </View>
    );
  }
  const stars = Math.max(0, Math.min(5, Math.round(review.rating)));
  return (
    <View className="gap-item">
      <Text className="text-[13px] font-semibold uppercase leading-[18px] tracking-wide text-muted-foreground">{label}</Text>
      <View accessibilityLabel={`${stars} out of 5 stars`} className="flex-row gap-[2px]">
        {Array.from({ length: 5 }, (_, i) => (
          <SymbolView key={i} {...symbolProps("star.fill")} size={18} tintColor={i < stars ? c.primary : c.border} />
        ))}
      </View>
      {review.comment ? <Text className="text-[17px] leading-[22px] text-foreground">{review.comment}</Text> : null}
    </View>
  );
}
