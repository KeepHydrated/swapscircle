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

const KEY = "trade-intro-seen";

type Art = "give" | "want" | "send";

const STEPS: { art: Art; title: string; body: string }[] = [
  { art: "give", title: "Pick what you'll give", body: "Tap one or more of your own items to offer." },
  { art: "want", title: "Choose what you want", body: "Their item is already picked. Switch to Their items to add more." },
  { art: "send", title: "Send your offer", body: "Tap Suggest trade and a chat opens so you can work it out together." },
];

const clamp = Extrapolation.CLAMP;

/** A small stand-in for a listing photo. */
function Tile({ children }: { children?: React.ReactNode }) {
  const c = useThemeColors();
  return (
    <View className="h-[64px] w-[64px] items-center justify-center rounded-[14px] bg-card">
      <SymbolView {...symbolProps("photo")} size={22} tintColor={c.mutedForeground} />
      {children}
    </View>
  );
}

/** The blue outline and checkmark that land on a tile when it is picked, between `from` and `to` of the loop. */
function Picked({ p, from, to }: { p: SharedValue<number>; from: number; to: number }) {
  const c = useThemeColors();
  const ring = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [from, to], [0, 1], clamp) }));
  const badge = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(p.value, [from, (from + to) / 2, to], [0, 1.25, 1], clamp) }],
  }));
  return (
    <>
      <Animated.View
        pointerEvents="none"
        className="absolute bottom-0 left-0 right-0 top-0 rounded-[14px] border-[3px] border-primary"
        style={ring}
      />
      <Animated.View
        pointerEvents="none"
        className="absolute right-[-6px] top-[-6px] h-[22px] w-[22px] items-center justify-center rounded-full bg-primary"
        style={badge}
      >
        <SymbolView {...symbolProps("checkmark")} size={12} tintColor={c.primaryForeground} />
      </Animated.View>
    </>
  );
}

/** A fingertip ripple, between `from` and `to` of the loop. */
function Tap({ p, from, to }: { p: SharedValue<number>; from: number; to: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [from, (from + to) / 2, to], [0, 0.35, 0], clamp),
    transform: [{ scale: interpolate(p.value, [from, to], [0.5, 1.6], clamp) }],
  }));
  return <Animated.View pointerEvents="none" className="absolute h-[44px] w-[44px] rounded-full bg-primary" style={style} />;
}

function GiveArt({ p }: { p: SharedValue<number> }) {
  return (
    <View className="flex-row gap-item">
      <Tile />
      <Tile>
        <Tap p={p} from={0.15} to={0.4} />
        <Picked p={p} from={0.25} to={0.45} />
      </Tile>
      <Tile>
        <Tap p={p} from={0.5} to={0.75} />
        <Picked p={p} from={0.6} to={0.8} />
      </Tile>
    </View>
  );
}

const SEGMENT = 92;

function WantArt({ p }: { p: SharedValue<number> }) {
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(p.value, [0.12, 0.32], [0, SEGMENT], clamp) }],
  }));
  return (
    <View className="items-center gap-item">
      <View className="flex-row rounded-full bg-card p-[3px]" style={{ width: SEGMENT * 2 + 6 }}>
        <Animated.View
          pointerEvents="none"
          className="absolute left-[3px] top-[3px] h-[26px] rounded-full bg-primary/20"
          style={[{ width: SEGMENT }, thumb]}
        />
        <Text className="h-[26px] text-center text-[13px] font-semibold leading-[26px] text-foreground" style={{ width: SEGMENT }}>
          Your items
        </Text>
        <Text className="h-[26px] text-center text-[13px] font-semibold leading-[26px] text-foreground" style={{ width: SEGMENT }}>
          Their items
        </Text>
      </View>
      <View className="flex-row gap-item">
        <Tile>
          <Picked p={p} from={0} to={0} />
        </Tile>
        <Tile>
          <Tap p={p} from={0.45} to={0.7} />
          <Picked p={p} from={0.55} to={0.75} />
        </Tile>
      </View>
    </View>
  );
}

function SendArt({ p }: { p: SharedValue<number> }) {
  const c = useThemeColors();
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(p.value, [0.1, 0.45], [-34, 0], clamp) }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(p.value, [0.1, 0.45], [34, 0], clamp) }] }));
  const badge = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(p.value, [0.35, 0.5, 0.6], [0, 1.2, 1], clamp) },
      { rotate: `${interpolate(p.value, [0.35, 0.8], [-180, 0], clamp)}deg` },
    ],
  }));
  return (
    <View className="flex-row items-center">
      <Animated.View style={left}>
        <Tile />
      </Animated.View>
      <Animated.View className="z-10 mx-[-10px] h-[40px] w-[40px] items-center justify-center rounded-full bg-primary" style={badge}>
        <SymbolView {...symbolProps("repeat")} size={20} tintColor={c.primaryForeground} />
      </Animated.View>
      <Animated.View style={right}>
        <Tile />
      </Animated.View>
    </View>
  );
}

/** A three-card walkthrough of suggesting a trade, shown the first time the trade screen opens on this phone. */
export function TradeIntro({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const still = useReduceMotion();
  const p = useSharedValue(0);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    AsyncStorage.getItem(KEY)
      .then((seen) => {
        if (live && seen !== "1") setOpen(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [enabled]);

  // Each card plays its little scene on a loop; with reduced motion it rests on the finished picture.
  useEffect(() => {
    if (!open) return;
    if (still) {
      p.value = 1;
      return;
    }
    p.value = 0;
    p.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(p);
  }, [open, step, still, p]);

  const close = () => {
    setOpen(false);
    void AsyncStorage.setItem(KEY, "1").catch(() => {});
  };

  const current = STEPS[step] ?? STEPS[0]!;
  const last = step === STEPS.length - 1;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/50 px-margin">
        <Pressable testID="popup-backdrop" accessibilityLabel="Close" onPress={close} className="absolute inset-0" />
        <View testID="trade-intro" accessibilityViewIsModal className="w-full max-w-[340px] gap-inset rounded-[24px] bg-card p-margin">
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={current.title}
            className="h-[150px] items-center justify-center overflow-hidden rounded-[18px] bg-secondary"
          >
            {current.art === "give" ? <GiveArt p={p} /> : current.art === "want" ? <WantArt p={p} /> : <SendArt p={p} />}
          </View>
          <View className="gap-stack">
            <Text className="text-[13px] font-semibold leading-[18px] text-primary">
              Step {step + 1} of {STEPS.length}
            </Text>
            <Text accessibilityRole="header" className="text-[22px] font-bold leading-[27px] text-foreground">
              {current.title}
            </Text>
            <Text className="min-h-[40px] text-[15px] leading-5 text-muted-foreground">{current.body}</Text>
          </View>
          <View className="flex-row items-center justify-center gap-stack" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {STEPS.map((s, i) => (
              <View key={s.art} className={i === step ? "h-[6px] w-[20px] rounded-full bg-primary" : "h-[6px] w-[6px] rounded-full bg-muted-foreground/40"} />
            ))}
          </View>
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
              accessibilityLabel={last ? "Start trading" : "Next"}
              onPress={last ? close : () => setStep(step + 1)}
              className="min-h-[50px] flex-1 items-center justify-center rounded-control bg-primary px-4 active:opacity-90"
            >
              <Text className="text-[17px] font-semibold text-primary-foreground">{last ? "Start trading" : "Next"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
