import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { FollowButton } from "@/components/app/FollowButton";
import { FollowCounts, FollowPanel, type FollowKind } from "@/components/app/FollowPanel";
import { Notice } from "@/components/app/Notice";
import { ItemCard } from "@/components/listings/ItemCard";
import { HeaderActions } from "@/components/native/HeaderActions";
import type { HeaderMenuItem } from "@/components/native/types";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { blockPerson, getUserProfile, unblockPerson } from "@/lib/api.gen";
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
  const [followOpen, setFollowOpen] = useState<FollowKind | null>(null);
  // Loaded again on signing in, which adds the follow button and totals.
  const me = session?.user.id;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => getUserProfile({ id }), [id, me]);
  // Signed-out visitors see the public part of a profile; it loads once we know whether they are signed in.
  const { state, reload } = useLoaded(load, !loading);
  const profile = state.status === "ready" ? state.data : null;
  // A backend saved before following existed sends none of these; the counts and the button then just aren't drawn.
  const follow = profile as { followerCount?: number; followingCount?: number; following?: boolean | null } | null;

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
        // Nobody reports or blocks themselves, and both need an account.
        ...(!session || session.user.id === id
          ? []
          : ([
              {
                label: "Report",
                icon: "flag",
                onPress: () => router.push({ pathname: "/report/[id]", params: { id, name: profile.name, kind: "user", avatar: profile.avatarUrl ?? "" } }),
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
            {[
              profile.memberSince ? `Since ${profile.memberSince}` : null,
              `${profile.tradesCompleted} ${profile.tradesCompleted === 1 ? "trade" : "trades"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {follow?.followerCount === undefined || follow.followingCount === undefined ? null : (
            // Visitors see the totals; the lists of people behind them need an account.
            <FollowCounts
              followers={follow.followerCount}
              following={follow.followingCount}
              onOpen={session ? setFollowOpen : () => router.push("/login")}
            />
          )}
        </View>
      </View>
      {profile.bio ? <Text className="pt-item text-[15px] leading-5 text-foreground">{profile.bio}</Text> : null}
      {/* Null on your own profile and across a block: no Follow then. */}
      {typeof follow?.following === "boolean" ? <FollowButton userId={id} following={follow.following} onChanged={() => void reload()} /> : null}
      {session || loading ? null : (
        <View className="pt-item">
          <Button onPress={() => router.push("/login")}>Log in to follow and trade</Button>
        </View>
      )}
    </View>
  ) : undefined;

  const empty = loading || state.status === "loading" ? (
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
      <Stack.Screen options={screenHeader(c)} />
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
      <FollowPanel kind={followOpen} onClose={() => setFollowOpen(null)} userId={id} />
    </>
  );
}
