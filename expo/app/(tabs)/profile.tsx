import { router } from "expo-router";
import { useJumpToTop } from "@/lib/use-jump-to-top";
import { useRef, useState } from "react";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, Text, View, type FlatListInstance } from "react-native";

import { Avatar } from "@/components/app/Avatar";
import { FollowCounts, FollowPanel, type FollowKind } from "@/components/app/FollowPanel";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { ItemCard } from "@/components/listings/ItemCard";
import { Button } from "@/components/ui/Button";
import { getMyProfile } from "@/lib/api.gen";
import { useColumns } from "@/lib/layout";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

export default function ProfileScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { columns, width } = useColumns(150, space.item, space.inset);
  const { session, loading } = useSession();
  const [followOpen, setFollowOpen] = useState<FollowKind | null>(null);
  const { state, reload } = useLoaded(getMyProfile, Boolean(session));
  const profile = session && state.status === "ready" ? state.data : null;
  // A backend saved before following existed sends no counts; the line stays off until it does.
  const follow = profile as { followerCount?: number; followingCount?: number } | null;
  const hasItems = Boolean(profile && profile.items.length > 0);

  const gear = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      onPress={() => router.push("/settings")}
      className="h-[44px] w-[44px] items-center justify-center self-start active:opacity-60"
    >
      <SymbolView {...symbolProps("gearshape")} size={24} tintColor={c.foreground} />
    </Pressable>
  );
  const header = (
    <View>
      {/* Settings hold log out, so the gear stays reachable even when the profile fails to load. */}
      {session && !profile ? <View className="items-end">{gear}</View> : null}
      {profile ? (
        <View className="pb-margin">
          <View className="flex-row items-start gap-item">
            <Avatar name={profile.name} url={profile.avatarUrl} size={64} />
            <View className="flex-1 gap-inline">
              <Text className="text-[22px] font-bold leading-7 text-foreground" numberOfLines={1}>
                {profile.name}
              </Text>
              <View className="flex-row items-center gap-inline">
                <SymbolView {...symbolProps("star.fill")} size={15} tintColor={c.primary} />
                <Text className="flex-1 text-[15px] leading-5 text-muted-foreground">
                  {profile.rating === null
                    ? "No reviews"
                    : `${profile.rating.toFixed(1)} (${profile.reviewCount})`}
                </Text>
              </View>
              <Text className="text-[15px] leading-5 text-muted-foreground">
                {[profile.memberSince ? `Since ${profile.memberSince}` : null, `${profile.tradesCompleted} ${profile.tradesCompleted === 1 ? "trade" : "trades"}`]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              {follow?.followerCount === undefined || follow.followingCount === undefined ? null : (
                <FollowCounts followers={follow.followerCount} following={follow.followingCount} onOpen={setFollowOpen} />
              )}
            </View>
            {gear}
          </View>
          {profile.bio ? <Text className="pt-item text-[15px] leading-5 text-foreground">{profile.bio}</Text> : null}
          <View className="mt-item flex-row gap-stack">
            <Button variant="tinted" className="flex-1 px-1" onPress={() => router.push("/edit-profile")}>
              Edit profile
            </Button>
            {hasItems ? (
              // Its own page, one listing per row, so scrolling the grid never opens an edit by accident.
              <Button variant="tinted" className="flex-1 px-1" onPress={() => router.push("/edit-items")}>
                Edit items
              </Button>
            ) : null}
            {/* Posting lives here, after the edit buttons, now that the bottom bar's middle spot is notifications. */}
            <Button variant="tinted" className="flex-1 px-1" onPress={() => router.push("/post")}>
              Add item
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Your profile lives here" body="Log in to see your listings and trades." />
  ) : state.status === "loading" ? (
    <View className="flex-row items-center gap-item">
      <View className="h-[64px] w-[64px] rounded-full bg-muted" />
      <View className="flex-1 gap-stack">
        <View className="h-[18px] w-1/2 rounded-full bg-muted" />
        <View className="h-[14px] w-1/3 rounded-full bg-muted" />
      </View>
    </View>
  ) : state.status === "failed" ? (
    <Notice title="Your profile didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Your profile isn't available here" body="It appears once the app is connected to SwapsCircle." />
  ) : (
    <Notice title="No listings yet" body="Items you put up for trade appear here.">
      <Button onPress={() => router.navigate("/post")}>Add an item</Button>
    </Notice>
  );

  // Tapping this page's icon in the bottom bar again puts the list back at the top at once.
  const list = useRef<FlatListInstance>(null);
  useJumpToTop(list);

  return (
    <>
    <FollowPanel kind={followOpen} onClose={() => setFollowOpen(null)} userId={session?.user.id ?? ""} own onChanged={() => void reload()} />
    <FlatList
      ref={list}
      key={columns}
      data={profile ? profile.items : []}
      keyExtractor={(item) => item.id}
      numColumns={columns}
      renderItem={({ item }) => (
        <ItemCard item={item} width={width} trail={() => (profile ? profile.items.map((other) => other.id) : [])} />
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
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
    />
    </>
  );
}
