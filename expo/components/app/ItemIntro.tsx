import AsyncStorage from "@react-native-async-storage/async-storage";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const KEY = "item-intro-seen";

const TITLE = "Swipe for more";
const BODY = "Swipe left or right to flip through the other items.";

const clamp = Extrapolation.CLAMP;
const CARD = 84;
const GAP = 12;

/** A small stand-in for a listing page. */
function Card() {
  const c = useThemeColors();
  return (
    <View className="items-center justify-center rounded-[14px] bg-card" style={{ width: CARD, height: 104 }}>
      <SymbolView {...symbolProps("photo")} size={24} tintColor={c.mutedForeground} />
    </View>
  );
}

/** Listings sliding past under a fingertip. Every card looks alike, so the loop reads as endless. */
function SwipeArt({ p }: { p: SharedValue<number> }) {
  const row = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(p.value, [0.2, 0.6], [0, -(CARD + GAP)], clamp) }],
  }));
  const finger = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.1, 0.2, 0.6, 0.72], [0, 0.4, 0.4, 0], clamp),
    transform: [{ translateX: interpolate(p.value, [0.2, 0.6], [38, -38], clamp) }],
  }));
  return (
    <View className="items-center justify-center">
      <Animated.View style={row}>
        <View style={{ flexDirection: "row", gap: GAP, width: CARD * 4 + GAP * 3 }}>
          <Card />
          <Card />
          <Card />
          <Card />
        </View>
      </Animated.View>
      <Animated.View pointerEvents="none" className="absolute h-[36px] w-[36px] rounded-full bg-primary" style={finger} />
    </View>
  );
}

/** A short walkthrough of an item page, shown the first time one opens on this phone: swipe between items. */
export function ItemIntro({ canSwipe }: { canSwipe: boolean }) {
  const [open, setOpen] = useState(false);
  const still = useReduceMotion();
  const p = useSharedValue(0);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(KEY)
      .then((seen) => {
        if (live && seen !== "1") setOpen(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  // The picture plays its little scene on a loop; with reduced motion it rests on the finished picture.
  useEffect(() => {
    if (!open) return;
    if (still) {
      p.value = 1;
      return;
    }
    p.value = 0;
    p.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(p);
  }, [open, still, p]);

  const close = () => {
    setOpen(false);
    void AsyncStorage.setItem(KEY, "1").catch(() => {});
  };

  if (!canSwipe) return null;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/50 px-margin">
        <Pressable testID="popup-backdrop" accessibilityLabel="Close" onPress={close} className="absolute inset-0" />
        <View testID="item-intro" accessibilityViewIsModal className="w-full max-w-[340px] gap-inset rounded-[24px] bg-card p-margin">
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={TITLE}
            className="h-[150px] items-center justify-center overflow-hidden rounded-[18px] bg-secondary"
          >
            <SwipeArt p={p} />
          </View>
          <View className="gap-stack">
            <Text accessibilityRole="header" className="text-[22px] font-bold leading-[27px] text-foreground">
              {TITLE}
            </Text>
            <Text className="min-h-[40px] text-[15px] leading-5 text-muted-foreground">{BODY}</Text>
          </View>
          <View className="flex-row gap-item">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Got it"
              onPress={close}
              className="min-h-[50px] flex-1 items-center justify-center rounded-control bg-primary px-4 active:opacity-90"
            >
              <Text className="text-[17px] font-semibold text-primary-foreground">Got it</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
