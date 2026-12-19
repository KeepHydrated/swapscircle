import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { FriendActions } from "@/components/app/FriendActions";
import { FriendsPanel } from "@/components/app/FriendsPanel";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { ItemCard } from "@/components/listings/ItemCard";
import { HeaderActions } from "@/components/native/HeaderActions";
import type { HeaderMenuItem } from "@/components/native/types";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { blockPerson, getUserProfile, unblockPerson, type GetUserProfileOutput } from "@/lib/api.gen";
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
  const { id } = useLocalSearchParams<{ id: string; name?: string; from?: string }>();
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

  const toast = useToast();
  // A backend saved before sharing sends no link; Share is then left out.
  const webUrl = (profile as { webUrl?: string } | null)?.webUrl;
  const block = () => {
    // Done at once, with a way back; they are also listed under Blocked people in Settings.
    blockPerson({ userId: id })
      .then(() => {
        if (router.canGoBack()) router.back();
        else router.replace("/");
        toast.show({
          message: `${profile?.name ?? "This person"} is blocked`,
          action: { label: "Undo", onPress: () => void unblockPerson({ userId: id }).catch(() => undefined) },
        });
      })
      .catch(() => toast.show({ message: "That didn't go through. Check your connection and try again." }));
  };
  const menu: HeaderMenuItem[] = profile
    ? [
        ...(webUrl
          ? [
              {
                label: "Share",
                icon: "square.and.arrow.up",
                onPress: () => void Share.share({ message: `${profile.name} on SwapsCircle: ${webUrl}`, url: webUrl }),
              } as const,
            ]
          : []),
        // Nobody reports or blocks themselves.
        ...(session?.user.id === id
          ? []
          : ([
              {
                label: "Report",
                icon: "flag",
                onPress: () => router.push({ pathname: "/report/[id]", params: { id, name: profile.name, kind: "user" } }),
              },
              { label: "Block", icon: "nosign", destructive: true, onPress: block },
            ] as const)),
        { label: "Close", icon: "xmark", onPress: () => undefined },
      ]
    : [];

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
      <Stack.Screen options={screenHeader(c, "")} />
      <HeaderActions actions={profile ? [{ icon: "ellipsis.circle", label: "More", menu }] : []} />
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
