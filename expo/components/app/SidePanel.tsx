import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { tempo } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

// A panel that slides in from the right over the page it was opened from; the dimmed page behind closes it.
export function SidePanel({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(Math.round(screen * 0.86), 420);
  // Stays mounted while it slides back out.
  const [shown, setShown] = useState(open);
  const shift = useSharedValue(1);

  useEffect(() => {
    if (open) {
      setShown(true);
      shift.value = withSpring(0, { duration: tempo.card, dampingRatio: 1 });
    } else {
      shift.value = withTiming(1, { duration: 200 }, (finished) => {
        if (finished) scheduleOnRN(setShown, false);
      });
    }
  }, [open, shift]);

  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value * width }] }));
  const scrim = useAnimatedStyle(() => ({ opacity: 1 - shift.value }));

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, scrim]}>
        <Pressable accessibilityLabel="Close" testID="side-panel-scrim" onPress={onClose} style={StyleSheet.absoluteFill} className="bg-black/50" />
      </Animated.View>
      <Animated.View
        testID="side-panel"
        style={[{ position: "absolute", top: 0, bottom: 0, right: 0, width, backgroundColor: c.background, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.border }, panel]}
      >
        <View style={{ paddingTop: insets.top + space.stack, paddingLeft: space.margin, paddingRight: space.stack }} className="flex-row items-center">
          <Text accessibilityRole="header" className="flex-1 text-[20px] font-bold leading-[25px] text-foreground" numberOfLines={1}>
            {title}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} className="h-[44px] w-[44px] items-center justify-center active:opacity-60">
            <SymbolView {...symbolProps("xmark")} size={18} tintColor={c.foreground} />
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: space.margin, paddingTop: space.item, paddingBottom: insets.bottom + space.group }}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}
