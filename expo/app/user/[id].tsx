import { Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { FriendActions } from "@/components/app/FriendActions";
import { FriendsPanel } from "@/components/app/FriendsPanel";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { ItemCard } from "@/components/listings/ItemCard";
import { Button } from "@/components/ui/Button";
import { getUserProfile, type GetUserProfileOutput } from "@/lib/api.gen";
import { useColumns } from "@/lib/layout";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

// Another person's profile: who they are, their standing, and what they have up for trade.
export default function UserProfileScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { id, from } = useLocalSearchParams<{ id: string; name?: string; from?: string }>();
  const { columns, width } = useColumns(150, space.item, space.inset);
  const { session, loading } = useSession();
  const [friendsOpen, setFriendsOpen] = useState(false);
  const load = useCallback(() => getUserProfile({ id }), [id]);
  const { state, reload } = useLoaded(load, Boolean(session));
  const profile = session && state.status === "ready" ? state.data : null;
  // A backend saved before friends were shown sends no count; the line then just isn't drawn.
  const friendCount = (profile as { friendCount?: number } | null)?.friendCount;
  // Missing from an older saved backend, and null on your own profile or across a block: no friend action then.
  const friendship = (profile as { friendship?: GetUserProfileOutput["friendship"] } | null)?.friendship;

  const header = profile ? (
    <View className="pb-margin">
      <View className="flex-row items-start gap-item">
        <Avatar name={profile.name} url={profile.avatarUrl} size={64} />
        <View className="flex-1 gap-inline">
          <Text accessibilityRole="header" className="text-[22px] font-bold leading-7 text-foreground" numberOfLines={1}>
            {profile.name}
          </Text>
          <View className="flex-row items-center gap-inline">
            <SymbolView {...symbolProps("star.fill")} size={15} tintColor={c.primary} />
            <Text className="flex-1 text-[15px] leading-5 text-muted-foreground">
              {profile.rating === null ? "No reviews" : `${profile.rating.toFixed(1)} (${profile.reviewCount})`}
            </Text>
          </View>
          <Text className="text-[15px] leading-5 text-muted-foreground">
            {[profile.memberSince ? `Since ${profile.memberSince}` : null, `${profile.tradesCompleted} ${profile.tradesCompleted === 1 ? "trade" : "trades"}`]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {friendCount === undefined ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${friendCount} ${friendCount === 1 ? "friend" : "friends"}`}
              onPress={() => setFriendsOpen(true)}
              className="min-h-[44px] justify-center self-start active:opacity-60"
            >
              <Text className="text-[15px] font-semibold leading-5 text-primary">
                {friendCount} {friendCount === 1 ? "friend" : "friends"}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
      {profile.bio ? <Text className="pt-item text-[15px] leading-5 text-foreground">{profile.bio}</Text> : null}
      {friendship ? <FriendActions userId={id} friendship={friendship} onChanged={() => void reload()} /> : null}
    </View>
  ) : undefined;

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Profiles live here" body="Log in to see this person's listings and trades." />
  ) : state.status === "loading" ? (
    <View className="flex-row items-center gap-item">
      <View className="h-[64px] w-[64px] rounded-full bg-muted" />
      <View className="flex-1 gap-stack">
        <View className="h-[18px] w-1/2 rounded-full bg-muted" />
        <View className="h-[14px] w-1/3 rounded-full bg-muted" />
      </View>
    </View>
  ) : state.status === "failed" ? (
    <Notice title="This profile didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Profiles aren't available here" body="They appear once the app is connected to SwapsCircle." />
  ) : (
    <Notice title="Nothing up for trade" body="Items this person lists will appear here." />
  );

  return (
    <>
      <Stack.Screen options={screenHeader(c, from ? `Back to ${from}` : "Back")} />
      <FlatList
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
          paddingTop: space.item,
          paddingBottom: insets.bottom + space.group,
          rowGap: space.margin,
          flexGrow: 1,
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
      />
      <FriendsPanel open={friendsOpen} onClose={() => setFriendsOpen(false)} userId={id} />
    </>
  );
}
