import { Stack } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ItemCard, ItemCardSkeleton, type Listing } from "@/components/listings/ItemCard";
import { Button } from "@/components/ui/Button";
import { listItemCategories, listItems } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { useColumns } from "@/lib/layout";
import { isBackendAvailable } from "@/lib/lovable-api";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Status = "loading" | "ready" | "failed" | "unavailable";

export default function BrowseScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { columns, width } = useColumns(150, space.item, space.inset);

  const [items, setItems] = useState<Listing[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // Only the newest request may fill the screen: a slow earlier one must not overwrite it.
  const request = useRef(0);

  const load = useCallback(
    async (mode: "replace" | "refresh") => {
      if (!isBackendAvailable()) {
        setStatus("unavailable");
        return;
      }
      const id = ++request.current;
      if (mode === "replace") setStatus("loading");
      try {
        const page = await listItems({
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(category ? { category } : {}),
        });
        if (id !== request.current) return;
        setItems(page.items);
        setNextOffset(page.nextOffset);
        setStatus("ready");
      } catch {
        if (id !== request.current) return;
        // A failed pull keeps the listings already on screen.
        if (mode === "replace") setStatus("failed");
      }
    },
    [search, category],
  );

  useEffect(() => {
    // Typing waits a moment so each letter is not its own request.
    const timer = setTimeout(() => void load("replace"), search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  useEffect(() => {
    if (!isBackendAvailable()) return;
    listItemCategories()
      .then((result) => setCategories(result.categories))
      .catch(() => setCategories([]));
  }, []);

  const loadMore = useCallback(async () => {
    if (nextOffset === null || loadingMore || status !== "ready") return;
    const id = request.current;
    setLoadingMore(true);
    try {
      const page = await listItems({
        offset: nextOffset,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(category ? { category } : {}),
      });
      if (id !== request.current) return;
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...page.items.filter((item) => !seen.has(item.id))];
      });
      setNextOffset(page.nextOffset);
    } catch {
      // The next scroll to the end tries again.
    } finally {
      setLoadingMore(false);
    }
  }, [nextOffset, loadingMore, status, search, category]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load("refresh");
    setRefreshing(false);
  }, [load]);

  const pick = (name: string | null) => {
    tick();
    setCategory(name);
  };

  const filtered = search.trim().length > 0 || category !== null;
  const chips = categories.length > 0 ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: space.inset, gap: space.stack }}
      style={{ marginHorizontal: -space.inset, marginBottom: space.item }}
    >
      <Chip label="All" selected={category === null} onPress={() => pick(null)} />
      {categories.map((name) => (
        <Chip key={name} label={name} selected={category === name} onPress={() => pick(name)} />
      ))}
    </ScrollView>
  ) : undefined;

  const empty =
    status === "loading" ? (
      <View className="flex-row flex-wrap" style={{ gap: space.item, rowGap: space.margin }}>
        {Array.from({ length: columns * 3 }, (_, i) => (
          <ItemCardSkeleton key={i} width={width} />
        ))}
      </View>
    ) : status === "failed" ? (
      <Notice title="Listings didn't load" body="Check your connection and try again.">
        <Button onPress={() => void load("replace")}>Try again</Button>
      </Notice>
    ) : status === "unavailable" ? (
      <Notice title="Listings aren't available here" body="They appear once the app is connected to SwapsCircle." />
    ) : filtered ? (
      <Notice title="Nothing matches" body="No listings fit this search right now.">
        <Button
          variant="tinted"
          onPress={() => {
            setSearch("");
            setCategory(null);
          }}
        >
          Show all listings
        </Button>
      </Notice>
    ) : (
      <Notice title="No listings yet" body="Items people put up for trade appear here." />
    );

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Browse",
          headerLargeTitleEnabled: true,
          headerShadowVisible: false,
          headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
          contentStyle: { backgroundColor: c.background },
          headerSearchBarOptions: {
            placeholder: "Search listings",
            hideWhenScrolling: false,
            onChangeText: (event) => setSearch(event.nativeEvent.text),
            onCancelButtonPress: () => setSearch(""),
          },
        }}
      />
      <FlatList
        key={columns}
        data={status === "ready" ? items : []}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        renderItem={({ item }) => <ItemCard item={item} width={width} />}
        columnWrapperStyle={columns > 1 ? { gap: space.item } : undefined}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingHorizontal: space.inset,
          paddingTop: space.stack,
          paddingBottom: insets.bottom + space.group,
          rowGap: space.margin,
          flexGrow: 1,
        }}
        ListHeaderComponent={chips}
        ListEmptyComponent={empty}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={c.mutedForeground} /> : undefined}
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={c.mutedForeground} />}
      />
    </>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn(
        "min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4 active:opacity-80",
        selected ? "bg-primary" : "bg-secondary",
      )}
    >
      <Text className={cn("text-[15px]", selected ? "font-semibold text-primary-foreground" : "text-foreground")}>
        {label}
      </Text>
    </Pressable>
  );
}

function Notice({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center gap-stack px-margin py-pause">
      <Text accessibilityRole="header" className="text-center text-[22px] font-bold leading-7 text-foreground">
        {title}
      </Text>
      <Text className="text-center text-[15px] leading-5 text-muted-foreground">{body}</Text>
      {children ? <View className="mt-item">{children}</View> : null}
    </View>
  );
}
