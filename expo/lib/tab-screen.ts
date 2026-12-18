import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";

import { space } from "./theme";

// Padding for a tab screen's scroll content. iOS insets it for the status bar and tab bar itself.
export function useTabScreenPadding(): { top: number; bottom: number } {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return {
    top: (Platform.OS === "ios" ? 0 : insets.top) + space.item,
    bottom: clearance + space.group,
  };
}
