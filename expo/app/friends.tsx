import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { LogInNotice, Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { listMyFriends, listUserFriends } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

// A person's friends, opened from the friend count on a profile: your own, or with `userId` someone else's.
// Each friend opens their profile.
export default function FriendsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const { userId, name } = useLocalSearchParams<{ userId?: string; name?: string }>();
  const load = useCallback(async () => (userId ? await listUserFriends({ id: userId }) : await listMyFriends()).friends, [userId]);
  const { state, reload } = useLoaded(load, Boolean(session));

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Friends live here" body="Log in to see them." />
  ) : state.status === "loading" ? (
    <View>
      {[0, 1, 2].map((n) => (
        <View key={n} className="min-h-[72px] flex-row items-center gap-item border-b border-border">
          <View className="h-[48px] w-[48px] rounded-full bg-muted" />
          <View className="h-[16px] w-1/2 rounded-full bg-muted" />
        </View>
      ))}
    </View>
  ) : state.status === "failed" ? (
    <Notice title="Friends didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Friends aren't available here" body="They appear once the app is connected to SwapsCircle." />
  ) : (
    <Notice title="No friends yet" body={userId ? "This person's friends will be listed here." : "People you add as friends on swapscircle.com are listed here."} />
  );

  return (
    <>
      <Stack.Screen options={screenHeader(c, userId && name ? `${name}'s friends` : "Friends")} />
      <FlatList
        data={session && state.status === "ready" ? state.data : []}
        keyExtractor={(friend) => friend.userId}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <Pressable
            testID="friend-row"
            accessibilityRole="button"
            accessibilityLabel={`${item.name}'s profile`}
            onPress={() => router.push({ pathname: "/user/[id]", params: { id: item.userId, name: item.name, from: "friends" } })}
            className="min-h-[72px] flex-row items-center gap-item border-b border-border active:opacity-60"
          >
            <Avatar name={item.name} url={item.avatarUrl} size={48} />
            <Text className="flex-1 text-[17px] leading-[22px] text-foreground" numberOfLines={1}>
              {item.name}
            </Text>
          </Pressable>
        )}
      />
    </>
  );
}
