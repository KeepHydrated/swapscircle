import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";

const KEY = "matches-intro-hidden";

/** Explains matches when Browse first shows one, until the person chooses "Don't show again" on this phone. */
export function MatchesIntro() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(KEY)
      .then((hidden) => {
        if (live && hidden !== "1") setOpen(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const never = () => {
    setOpen(false);
    void AsyncStorage.setItem(KEY, "1").catch(() => {});
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/50 px-margin">
        <Pressable testID="popup-backdrop" accessibilityLabel="Close" onPress={() => setOpen(false)} className="absolute inset-0" />
        <View testID="matches-intro" accessibilityViewIsModal className="w-full max-w-[340px] gap-stack rounded-[20px] bg-card p-margin">
          <Text accessibilityRole="header" className="text-[20px] font-bold leading-[25px] text-foreground">
            What are matches?
          </Text>
          <Text className="text-[15px] leading-5 text-muted-foreground">
            A match is someone else's item that fits what you're looking for, when your item also fits what they're looking for.
          </Text>
          <Text className="pb-stack text-[15px] leading-5 text-muted-foreground">
            Your matches come first in Browse. Tap the checkmark on a match to offer a trade. The small round photo shows which of your items it matches.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Got it"
            onPress={() => setOpen(false)}
            className="min-h-[50px] items-center justify-center rounded-control bg-primary px-4 active:opacity-90"
          >
            <Text className="text-[17px] font-semibold text-primary-foreground">Got it</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Don't show again"
            onPress={never}
            className="min-h-[44px] items-center justify-center rounded-control px-4 active:opacity-60"
          >
            <Text className="text-[16px] font-semibold leading-[21px] text-foreground">Don't show again</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
