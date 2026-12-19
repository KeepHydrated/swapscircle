import { useEffect, useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { followUser, unfollowUser } from "@/lib/api.gen";

// Follow or unfollow someone from their profile. It takes effect at once, with nothing for them to accept,
// and settles on what the server answers; nothing pops up, as on the website.
export function FollowButton({ userId, following, onChanged }: { userId: string; following: boolean; onChanged: () => void }) {
  const [shown, setShown] = useState(following);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => setShown(following), [following]);

  const toggle = async () => {
    if (busy) return;
    const before = shown;
    setBusy(true);
    setFailed(false);
    setShown(!before);
    try {
      setShown((await (before ? unfollowUser : followUser)({ id: userId })).following);
      onChanged();
    } catch {
      setShown(before);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="mt-item gap-inline">
      <Button
        testID={shown ? "follow-following" : "follow-follow"}
        variant={shown ? "tinted" : "default"}
        accessibilityState={{ selected: shown }}
        onPress={() => void toggle()}
      >
        {shown ? "Following" : "Follow"}
      </Button>
      {failed ? <Text className="text-[13px] leading-[18px] text-destructive">That didn't go through. Check your connection and try again.</Text> : null}
    </View>
  );
}
