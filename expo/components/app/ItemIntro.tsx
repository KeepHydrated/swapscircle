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

type Art = "swipe" | "like";

const STEPS: { art: Art; title: string; body: string }[] = [
  { art: "swipe", title: "Swipe for more", body: "Swipe left or right to flip through the other items." },
  { art: "like", title: "Like it to save it", body: "Tap the heart and the item is kept in your Likes tab." },
];

const clamp = Extrapolation.CLAMP;
const CARD = 84;
const GAP = 12;

/** A small stand-in for a listing page. */
function Card({ children }: { children?: React.ReactNode }) {
  const c = useThemeColors();
  return (
    <View className="items-center justify-center rounded-[14px] bg-card" style={{ width: CARD, height: 104 }}>
      <SymbolView {...symbolProps("photo")} size={24} tintColor={c.mutedForeground} />
      {children}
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

/** A heart filling in, and its count going up, under a tap. */
function LikeArt({ p }: { p: SharedValue<number> }) {
  const c = useThemeColors();
  const tap = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.2, 0.32, 0.45], [0, 0.35, 0], clamp),
    transform: [{ scale: interpolate(p.value, [0.2, 0.45], [0.5, 1.7], clamp) }],
  }));
  const empty = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.3, 0.36], [1, 0], clamp) }));
  const full = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.3, 0.36], [0, 1], clamp),
    transform: [{ scale: interpolate(p.value, [0.3, 0.42, 0.55], [0.4, 1.35, 1], clamp) }],
  }));
  return (
    <Card>
      <View className="absolute right-[-22px] top-[-14px] items-center justify-center">
        <Animated.View pointerEvents="none" className="absolute h-[44px] w-[44px] rounded-full bg-primary" style={tap} />
        <View className="h-[40px] flex-row items-center gap-[4px] rounded-full bg-background px-[10px]">
          <View className="h-[20px] w-[20px] items-center justify-center">
            <Animated.View className="absolute" style={empty}>
              <SymbolView {...symbolProps("heart")} size={20} tintColor={c.foreground} />
            </Animated.View>
            <Animated.View className="absolute" style={full}>
              <SymbolView {...symbolProps("heart.fill")} size={20} tintColor={c.primary} />
            </Animated.View>
          </View>
          <View className="h-[20px] w-[10px]">
            <Animated.Text className="absolute text-[14px] font-semibold leading-5 text-foreground" style={empty}>
              0
            </Animated.Text>
            <Animated.Text className="absolute text-[14px] font-semibold leading-5 text-foreground" style={full}>
              1
            </Animated.Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

/** A short walkthrough of an item page, shown the first time one opens on this phone: swipe between items, like to save. */
export function ItemIntro({ canSwipe, canLike }: { canSwipe: boolean; canLike: boolean }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const still = useReduceMotion();
  const p = useSharedValue(0);
  const steps = STEPS.filter((s) => (s.art === "swipe" ? canSwipe : canLike));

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

  // Each card plays its little scene on a loop; with reduced motion it rests on the finished picture.
  useEffect(() => {
    if (!open) return;
    if (still) {
      p.value = 1;
      return;
    }
    p.value = 0;
    p.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(p);
  }, [open, step, still, p]);

  const close = () => {
    setOpen(false);
    void AsyncStorage.setItem(KEY, "1").catch(() => {});
  };

  const current = steps[Math.min(step, steps.length - 1)];
  if (!current) return null;
  const last = step >= steps.length - 1;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/50 px-margin">
        <View testID="item-intro" accessibilityViewIsModal className="w-full max-w-[340px] gap-inset rounded-[24px] bg-card p-margin">
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={current.title}
            className="h-[150px] items-center justify-center overflow-hidden rounded-[18px] bg-secondary"
          >
            {current.art === "swipe" ? <SwipeArt p={p} /> : <LikeArt p={p} />}
          </View>
          <View className="gap-stack">
            <Text accessibilityRole="header" className="text-[22px] font-bold leading-[27px] text-foreground">
              {current.title}
            </Text>
            <Text className="min-h-[40px] text-[15px] leading-5 text-muted-foreground">{current.body}</Text>
          </View>
          {steps.length > 1 ? (
            <View className="flex-row items-center justify-center gap-stack" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {steps.map((s, i) => (
                <View key={s.art} className={i === step ? "h-[6px] w-[20px] rounded-full bg-primary" : "h-[6px] w-[6px] rounded-full bg-muted-foreground/40"} />
              ))}
            </View>
          ) : null}
          <View className="flex-row gap-item">
            {last ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Skip"
                onPress={close}
                className="min-h-[50px] min-w-[72px] items-center justify-center rounded-control px-4 active:opacity-60"
              >
                <Text className="text-[17px] font-semibold text-foreground">Skip</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={last ? "Got it" : "Next"}
              onPress={last ? close : () => setStep(step + 1)}
              className="min-h-[50px] flex-1 items-center justify-center rounded-control bg-primary px-4 active:opacity-90"
            >
              <Text className="text-[17px] font-semibold text-primary-foreground">{last ? "Got it" : "Next"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
