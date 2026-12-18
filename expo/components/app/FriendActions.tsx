import { useEffect, useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { answerFriendRequest, removeFriendship, requestFriend, type GetUserProfileOutput } from "@/lib/api.gen";

type Friendship = NonNullable<GetUserProfileOutput["friendship"]>;

// The friend action on someone's profile: add them, take a request back, answer theirs, or end the friendship.
// The button changes at once and settles on what the server answers; nothing pops up for a request, as on the website.
export function FriendActions({ userId, friendship, onChanged }: { userId: string; friendship: Friendship; onChanged: () => void }) {
  const [shown, setShown] = useState(friendship);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Ending a friendship can't be taken back without a new request, so it asks first.
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setShown(friendship), [friendship]);

  const act = async (next: Friendship, call: () => Promise<{ friendship: Friendship }>) => {
    if (busy) return;
    const before = shown;
    setBusy(true);
    setFailed(false);
    setConfirming(false);
    setShown(next);
    try {
      setShown((await call()).friendship);
      onChanged();
    } catch {
      setShown(before);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const buttons =
    shown === "none" ? (
      <Button testID="friend-add" className="flex-1" onPress={() => void act("requested", () => requestFriend({ id: userId }))}>
        Add friend
      </Button>
    ) : shown === "requested" ? (
      <Button testID="friend-cancel" variant="tinted" className="flex-1" onPress={() => void act("none", () => removeFriendship({ id: userId }))}>
        Cancel friend request
      </Button>
    ) : shown === "incoming" ? (
      <>
        <Button testID="friend-accept" className="flex-1" onPress={() => void act("friends", () => answerFriendRequest({ id: userId, accept: true }))}>
          Accept friend
        </Button>
        <Button testID="friend-decline" variant="tinted" className="flex-1" onPress={() => void act("none", () => answerFriendRequest({ id: userId, accept: false }))}>
          Decline
        </Button>
      </>
    ) : shown === "friends" && confirming ? (
      <>
        <Button testID="friend-remove" variant="tinted" className="flex-1" onPress={() => void act("none", () => removeFriendship({ id: userId }))}>
          Remove friend
        </Button>
        <Button testID="friend-keep" className="flex-1" onPress={() => setConfirming(false)}>
          Keep
        </Button>
      </>
    ) : shown === "friends" ? (
      <Button testID="friend-friends" variant="tinted" className="flex-1" onPress={() => setConfirming(true)}>
        Friends
      </Button>
    ) : null;

  // A state this build doesn't know yet offers no action.
  if (!buttons) return null;
  return (
    <View className="mt-item gap-inline">
      <View className="flex-row gap-stack">{buttons}</View>
      {failed ? <Text className="text-[13px] leading-[18px] text-destructive">That didn't go through. Check your connection and try again.</Text> : null}
    </View>
  );
}
