import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/app/Avatar";
import { Notice } from "@/components/app/Notice";
import { SidePanel } from "@/components/app/SidePanel";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { answerFriendRequest, listMyFriendRequests } from "@/lib/api.gen";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { isSampleFriend, SAMPLE_FRIEND_REQUESTS } from "@/lib/sample-friends";
import { useLoaded } from "@/lib/use-loaded";

// The friend requests waiting for your answer, in a panel over your profile. An answered request leaves the list at once.
export function FriendRequestsPanel({ open, onClose, onAnswered }: { open: boolean; onClose: () => void; onAnswered: () => void }) {
  const load = useCallback(async () => (await listMyFriendRequests()).requests, []);
  const { state, reload } = useLoaded(load, open);
  const [answered, setAnswered] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const toast = useToast();
  const c = useThemeColors();
  // The preview fills the list out with labelled samples after the real requests; the installed app shows only real ones.
  const all = state.status === "ready" ? (Platform.OS === "web" ? [...state.data, ...SAMPLE_FRIEND_REQUESTS] : state.data) : [];
  const waiting = all.filter((person) => !answered.includes(person.userId));

  const answer = async (userId: string, accept: boolean) => {
    setFailed(false);
    setAnswered((ids) => [...ids, userId]);
    // A sample leaves the list and nothing is saved.
    if (isSampleFriend(userId)) return;
    try {
      await answerFriendRequest({ id: userId, accept });
      onAnswered();
    } catch {
      // The request comes back so it can be answered again.
      setAnswered((ids) => ids.filter((id) => id !== userId));
      setFailed(true);
    }
  };

  return (
    <SidePanel open={open} title="Friend requests" onClose={onClose}>
      {failed ? <Text className="pb-stack text-[13px] leading-[18px] text-destructive">That didn't go through. Check your connection and try again.</Text> : null}
      {waiting.length > 0 ? (
        waiting.map((person) => (
          <View key={person.userId} testID="friend-request" className="min-h-[64px] flex-row items-center gap-stack border-b border-border">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${person.name}'s profile`}
              onPress={() => {
                onClose();
                if (isSampleFriend(person.userId)) return toast.show({ message: "This is a sample request, so there's no profile to open." });
                router.push({ pathname: "/user/[id]", params: { id: person.userId, name: person.name, from: "profile" } });
              }}
              className="min-h-[44px] flex-1 flex-row items-center gap-item active:opacity-60"
            >
              <Avatar name={person.name} url={person.avatarUrl} size={40} />
              <View className="flex-1">
                <Text className="text-[16px] leading-[21px] text-foreground" numberOfLines={1}>
                  {person.name}
                </Text>
                {isSampleFriend(person.userId) ? (
                  <Text testID="sample-badge" className="text-[12px] leading-[16px] text-muted-foreground">
                    Sample
                  </Text>
                ) : null}
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Accept ${person.name}`}
              onPress={() => void answer(person.userId, true)}
              className="min-h-[44px] justify-center active:opacity-60"
            >
              <View className="rounded-full bg-primary px-[14px] py-[7px]">
                <Text className="text-[14px] font-semibold leading-[18px] text-primary-foreground">Accept</Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Decline ${person.name}`}
              onPress={() => void answer(person.userId, false)}
              className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
            >
              <SymbolView {...symbolProps("xmark")} size={18} tintColor={c.mutedForeground} />
            </Pressable>
          </View>
        ))
      ) : state.status === "ready" ? (
        <Notice title="No friend requests" body="When someone asks to be your friend, you can answer here." />
      ) : state.status === "failed" ? (
        <Notice title="Friend requests didn't load" body="Check your connection and try again.">
          <Button onPress={() => void reload()}>Try again</Button>
        </Notice>
      ) : state.status === "unavailable" ? (
        <Notice title="Friend requests aren't available here" body="They appear once the app is connected to SwapsCircle." />
      ) : (
        <View>
          {[0, 1].map((n) => (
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
