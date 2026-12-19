import { router } from "expo-router";
import { useJumpToTop } from "@/lib/use-jump-to-top";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, type ScrollViewInstance, Text, View, type FlatListInstance } from "react-native";
import { SymbolView } from "expo-symbols";
import { useShown } from "@/lib/hidden-store";

import { Chip } from "@/components/app/Chip";
import { ItemCard, ItemCardSkeleton, type Listing } from "@/components/listings/ItemCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { listItemCategories, listItems, type ListItemsInput } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { useColumns } from "@/lib/layout";
import { isBackendAvailable } from "@/lib/lovable-api";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Status = "loading" | "ready" | "failed" | "unavailable";
type Conditions = NonNullable<ListItemsInput["conditions"]>;
type Prices = NonNullable<ListItemsInput["priceRanges"]>;
type Subcategories = NonNullable<ListItemsInput["subcategories"]>;
// A chosen category opens its own menu of sub-categories.
type Menu = "condition" | "price" | "category" | { category: string };

// The same choices as the website's search filters.
const CONDITIONS: Conditions = ["New", "Like New", "Good", "Fair", "Poor"];
const PRICES: Prices = ["$0-50", "$50-100", "$100-250", "$250-500", "$500+"];

const toggled = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((other) => other !== value) : [...list, value]);

const sameMenu = (a: Menu | null, b: Menu): boolean =>
  typeof a === "object" && a !== null && typeof b === "object" ? a.category === b.category : a === b;

export default function BrowseScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { columns, width } = useColumns(150, space.item, space.inset);

  const [items, setItems] = useState<Listing[]>([]);
  // Without the listings just hidden on this phone.
  const shown = useShown(items);
  const [status, setStatus] = useState<Status>("loading");
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategories>({});
  const [pickedSubs, setPickedSubs] = useState<Subcategories>({});
  const [conditions, setConditions] = useState<Conditions>([]);
  const [prices, setPrices] = useState<Prices>([]);
  const [friendsOnly, setFriendsOnly] = useState(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  const { session } = useSession();
  const [search, setSearch] = useState("");
  // Only the newest request may fill the screen: a slow earlier one must not overwrite it.
  const request = useRef(0);
  const filterRow = useRef<ScrollViewInstance>(null);
  const revealPicked = useRef(false);
  // Once the row has laid out its new chips, bring the picked categories at its end into view.
  useEffect(() => {
    if (!revealPicked.current) return;
    revealPicked.current = false;
    const timer = setTimeout(() => filterRow.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [picked]);
  // Following only means nothing without an account, so signing out switches it off.
  const friends = friendsOnly && Boolean(session);
  const filters = useMemo<ListItemsInput>(
    () => ({
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(picked.length > 0 ? { categories: picked } : {}),
      ...(Object.keys(pickedSubs).length > 0 ? { subcategories: pickedSubs } : {}),
      ...(conditions.length > 0 ? { conditions } : {}),
      ...(prices.length > 0 ? { priceRanges: prices } : {}),
      ...(friends ? { followingOnly: true } : {}),
    }),
    [search, picked, pickedSubs, conditions, prices, friends],
  );

  const load = useCallback(
    async (mode: "replace" | "refresh") => {
      if (!isBackendAvailable()) {
        setStatus("unavailable");
        return;
      }
      const id = ++request.current;
      if (mode === "replace") setStatus("loading");
      try {
        const page = await listItems(filters);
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
    [filters],
  );

  useEffect(() => {
    // Typing waits a moment so each letter is not its own request.
    const timer = setTimeout(() => void load("replace"), search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  useEffect(() => {
    if (!isBackendAvailable()) return;
    listItemCategories()
      .then((result) => {
        setCategories(result.categories);
        // A backend saved before sub-categories existed leaves them out.
        setSubcategories((result as { subcategories?: Subcategories }).subcategories ?? {});
      })
      .catch(() => setCategories([]));
  }, []);

  const loadMore = useCallback(async () => {
    if (nextOffset === null || loadingMore || status !== "ready") return;
    const id = request.current;
    setLoadingMore(true);
    try {
      const page = await listItems({ ...filters, offset: nextOffset });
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
  }, [nextOffset, loadingMore, status, filters]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load("refresh");
    setRefreshing(false);
  }, [load]);

  const openMenu = (name: Menu) => {
    tick();
    setMenu((current) => (sameMenu(current, name) ? null : name));
  };
  // Dropping a category drops what was chosen inside it.
  const toggleCategory = (name: string) => {
    // Picked categories sit at the end of the row: scroll there once the row has grown.
    revealPicked.current = true;
    setPicked((list) => toggled(list, name));
    setPickedSubs(({ [name]: _dropped, ...rest }) => rest);
  };
  const toggleSub = (category: string, name: string) =>
    setPickedSubs(({ [category]: current = [], ...rest }) => {
      const next = toggled(current, name);
      return next.length > 0 ? { ...rest, [category]: next } : rest;
    });
  const toggleFriends = () => {
    if (!session) {
      router.push("/login");
      return;
    }
    tick();
    setFriendsOnly((on) => !on);
  };
  const clearFilters = () => {
    setSearch("");
    setPicked([]);
    setPickedSubs({});
    setConditions([]);
    setPrices([]);
    setFriendsOnly(false);
    setMenu(null);
  };

  const filtered = Object.keys(filters).length > 0;
  const options =
    menu === "condition"
      ? CONDITIONS.map((name) => ({ name, on: conditions.includes(name), press: () => setConditions((list) => toggled(list, name)) }))
      : menu === "price"
        ? PRICES.map((name) => ({ name, on: prices.includes(name), press: () => setPrices((list) => toggled(list, name)) }))
        : menu === "category"
          ? categories.map((name) => ({ name, on: picked.includes(name), press: () => toggleCategory(name) }))
          : menu
            ? (subcategories[menu.category] ?? []).map((name) => ({
                name,
                on: (pickedSubs[menu.category] ?? []).includes(name),
                press: () => toggleSub(menu.category, name),
              }))
            : [];
  // One dropdown for each chosen category that has sub-categories, as on the website.
  const subMenus = picked.filter((name) => (subcategories[name]?.length ?? 0) > 0);
  const header = (
    <View>
      <View className="mb-item flex-row items-center gap-stack">
        {/* The website's round M button: straight to the listings that match yours. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Matches"
          onPress={() => router.push(session ? "/matches" : "/login")}
          className="h-[44px] w-[44px] items-center justify-center rounded-full bg-foreground active:opacity-70"
        >
          <Text className="text-[17px] font-bold leading-[22px] text-background">M</Text>
        </Pressable>
        <View className="flex-1 justify-center">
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
      </View>
      <ScrollView
        ref={filterRow}
        horizontal
        showsHorizontalScrollIndicator
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.inset, gap: space.stack, paddingBottom: space.stack }}
        style={{ marginHorizontal: -space.inset, marginBottom: space.item }}
      >
        {/* Resets the filters and keeps the search text, like the website's button. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear filters"
          onPress={() => {
            tick();
            setPicked([]);
            setPickedSubs({});
            setConditions([]);
            setPrices([]);
            setFriendsOnly(false);
            setMenu(null);
          }}
          className="h-[44px] w-[44px] items-center justify-center rounded-full bg-secondary active:opacity-80"
        >
          <SymbolView {...symbolProps("arrow.clockwise")} size={18} tintColor={c.foreground} />
        </Pressable>
        <Chip label="Following" icon="person.2" selected={friends} onPress={toggleFriends} />
        <Chip label="Condition" count={conditions.length} expanded={menu === "condition"} onPress={() => openMenu("condition")} />
        <Chip label="Price" count={prices.length} expanded={menu === "price"} onPress={() => openMenu("price")} />
        {categories.length > 0 ? (
          <Chip label="Category" count={picked.length} expanded={menu === "category"} onPress={() => openMenu("category")} />
        ) : null}
        {/* The picked categories sit at the end; picking one scrolls the row over to them. */}
        {picked.map((name) =>
          subMenus.includes(name) ? (
            <Chip
              key={name}
              label={name}
              selected
              count={pickedSubs[name]?.length ?? 0}
              expanded={sameMenu(menu, { category: name })}
              onPress={() => openMenu({ category: name })}
            />
          ) : (
            // A category with no sub-categories still shows; tapping it takes it off.
            <Chip key={name} label={name} selected onPress={() => toggleCategory(name)} />
          ),
        )}
      </ScrollView>
      {menu && options.length > 0 ? (
        <View className="mb-item flex-row flex-wrap gap-stack">
          {options.map((option) => (
            <Chip
              key={option.name}
              label={option.name}
              selected={option.on}
              onPress={() => {
                tick();
                option.press();
              }}
            />
          ))}
        </View>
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
          onPress={clearFilters}
        >
          Show all listings
        </Button>
      </Notice>
    ) : (
      <Notice title="No listings yet" body="Items people put up for trade appear here." />
    );

  // Tapping this page's icon in the bottom bar again puts the list back at the top at once.
  const list = useRef<FlatListInstance>(null);
  useJumpToTop(list);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        ref={list}
        key={columns}
        data={status === "ready" ? shown : []}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        renderItem={({ item }) => <ItemCard item={item} width={width} trail={() => shown.map((other) => other.id)} />}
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
