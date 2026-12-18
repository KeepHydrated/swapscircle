import { router } from "expo-router";
import { useJumpToTop } from "@/lib/use-jump-to-top";
import { useCallback, useRef } from "react";
import { FlatList, View, type FlatListInstance } from "react-native";
import { useShown } from "@/lib/hidden-store";

import { LogInNotice, Notice } from "@/components/app/Notice";
import { ItemCard, ItemCardSkeleton } from "@/components/listings/ItemCard";
import { Button } from "@/components/ui/Button";
import { listLikedItems } from "@/lib/api.gen";
import { useColumns } from "@/lib/layout";
import { useSession } from "@/lib/supabase-auth";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

export default function LikesScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { columns, width } = useColumns(150, space.item, space.inset);
  const { session, loading } = useSession();
  const load = useCallback(async () => (await listLikedItems()).items, []);
  const { state, reload } = useLoaded(load, Boolean(session));
  // Without the listings just hidden on this phone.
  const shown = useShown(session && state.status === "ready" ? state.data : []);

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Your likes live here" body="Log in to see the listings you liked." />
  ) : state.status === "loading" ? (
    <View className="flex-row flex-wrap" style={{ gap: space.item, rowGap: space.margin }}>
      {Array.from({ length: columns * 2 }, (_, i) => (
        <ItemCardSkeleton key={i} width={width} />
      ))}
    </View>
  ) : state.status === "failed" ? (
    <Notice title="Your likes didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Likes aren't available here" body="They appear once the app is connected to SwapsCircle." />
  ) : (
    <Notice title="No likes yet" body="Tap the heart on a listing to keep it here.">
      <Button variant="tinted" onPress={() => router.navigate("/")}>
        Browse listings
      </Button>
    </Notice>
  );

  // Tapping this page's icon in the bottom bar again puts the list back at the top at once.
  const list = useRef<FlatListInstance>(null);
  useJumpToTop(list);

  return (
    <FlatList
      ref={list}
      key={columns}
      data={shown}
      keyExtractor={(item) => item.id}
      numColumns={columns}
      renderItem={({ item }) => (
        <ItemCard item={item} width={width} trail={() => shown.map((other) => other.id)} />
      )}
      columnWrapperStyle={columns > 1 ? { gap: space.item } : undefined}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{
        paddingHorizontal: space.inset,
        paddingTop: padding.top,
        paddingBottom: padding.bottom,
        rowGap: space.margin,
        flexGrow: 1,
      }}
      ListEmptyComponent={empty}
    />
  );
}
