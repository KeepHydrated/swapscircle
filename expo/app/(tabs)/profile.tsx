import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback } from "react";
import { FlatList, Text, View } from "react-native";

import { Avatar } from "@/components/app/Avatar";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { ItemCard } from "@/components/listings/ItemCard";
import { Button } from "@/components/ui/Button";
import { getMyProfile } from "@/lib/api.gen";
import { useColumns } from "@/lib/layout";
import { forgetLikes } from "@/lib/liked-store";
import { signOut, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

export default function ProfileScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { columns, width } = useColumns(150, space.item, space.inset);
  const { session, loading } = useSession();
  const { state, reload } = useLoaded(getMyProfile, Boolean(session));
  const profile = session && state.status === "ready" ? state.data : null;

  const header = (
    <View>
      {profile ? (
        <View className="pb-margin">
          <View className="flex-row items-center gap-item">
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
            </View>
          </View>
          {profile.bio ? <Text className="pt-item text-[15px] leading-5 text-foreground">{profile.bio}</Text> : null}
          <Button variant="tinted" className="mt-item" onPress={() => router.push("/edit-profile")}>
            Edit profile
          </Button>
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
    <Notice title="No listings yet" body="Items you put up for trade on swapscircle.com appear here." />
  );

  return (
    <FlatList
      key={columns}
      data={profile ? profile.items : []}
      keyExtractor={(item) => item.id}
      numColumns={columns}
      renderItem={({ item }) => <ItemCard item={item} width={width} />}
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
      ListFooterComponent={
        session ? (
          <View className="items-center pt-group">
            <Button variant="ghost" onPress={() => {
                forgetLikes();
                void signOut();
              }}>
              Log out
            </Button>
          </View>
        ) : undefined
      }
    />
  );
}
