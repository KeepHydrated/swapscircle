import { router } from "expo-router";
import { useCallback } from "react";
import { Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/app/Avatar";
import { Notice } from "@/components/app/Notice";
import { SidePanel } from "@/components/app/SidePanel";
import { Button } from "@/components/ui/Button";
import { listMyFriends, listUserFriends } from "@/lib/api.gen";
import { useLoaded } from "@/lib/use-loaded";

// A person's friends in a panel that slides over the profile it was opened from: your own, or with `userId`
// someone else's. Each friend closes the panel and opens their profile.
export function FriendsPanel({ open, onClose, userId }: { open: boolean; onClose: () => void; userId?: string }) {
  const load = useCallback(async () => (userId ? await listUserFriends({ id: userId }) : await listMyFriends()).friends, [userId]);
  // Nothing is fetched until the panel is first opened.
  const { state, reload } = useLoaded(load, open);

  return (
    <SidePanel open={open} title="Friends" onClose={onClose}>
      {state.status === "ready" && state.data.length > 0 ? (
        state.data.map((friend) => (
          <Pressable
            key={friend.userId}
            testID="friend-row"
            accessibilityRole="button"
            accessibilityLabel={`${friend.name}'s profile`}
            onPress={() => {
              onClose();
              router.push({ pathname: "/user/[id]", params: { id: friend.userId, name: friend.name, from: "profile" } });
            }}
            className="min-h-[72px] flex-row items-center gap-item border-b border-border active:opacity-60"
          >
            <Avatar name={friend.name} url={friend.avatarUrl} size={48} />
            <Text className="flex-1 text-[17px] leading-[22px] text-foreground" numberOfLines={1}>
              {friend.name}
            </Text>
          </Pressable>
        ))
      ) : state.status === "ready" ? (
        <Notice title="No friends yet" body={userId ? "This person's friends will be listed here." : "People you add as friends on swapscircle.com are listed here."} />
      ) : state.status === "failed" ? (
        <Notice title="Friends didn't load" body="Check your connection and try again.">
          <Button onPress={() => void reload()}>Try again</Button>
        </Notice>
      ) : state.status === "unavailable" ? (
        <Notice title="Friends aren't available here" body="They appear once the app is connected to SwapsCircle." />
      ) : (
        <View>
          {[0, 1, 2].map((n) => (
            <View key={n} className="min-h-[72px] flex-row items-center gap-item border-b border-border">
              <View className="h-[48px] w-[48px] rounded-full bg-muted" />
              <View className="h-[16px] w-1/2 rounded-full bg-muted" />
            </View>
          ))}
        </View>
      )}
    </SidePanel>
  );
}
