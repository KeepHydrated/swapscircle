import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SymbolView } from "expo-symbols";

import { ItemCard, ItemCardSkeleton, type Listing } from "@/components/listings/ItemCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { listItemCategories, listItems } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { useColumns } from "@/lib/layout";
import { isBackendAvailable } from "@/lib/lovable-api";
import { symbolProps } from "@/lib/symbols";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Status = "loading" | "ready" | "failed" | "unavailable";

export default function BrowseScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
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
  const header = (
    <View>
      <View className="mb-item justify-center">
        <Input
          value={search}
          onChangeText={setSearch}
          placeholder="Search listings"
          accessibilityLabel="Search listings"
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          className={search.length > 0 ? "pr-[44px]" : undefined}
        />
        {search.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => setSearch("")}
            className="absolute right-0 h-[44px] w-[44px] items-center justify-center active:opacity-60"
          >
            <SymbolView {...symbolProps("xmark")} size={18} tintColor={c.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
      {categories.length > 0 ? (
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
      ) : null}
    </View>
  );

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
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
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
          paddingTop: padding.top,
          paddingBottom: padding.bottom,
          rowGap: space.margin,
          flexGrow: 1,
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={c.mutedForeground} /> : undefined}
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={c.mutedForeground} />}
      />
    </KeyboardAvoidingView>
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
