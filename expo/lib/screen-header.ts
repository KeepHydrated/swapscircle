import { Platform } from "react-native";

import type { ThemeColors } from "./theme";

// The header of a screen pushed over the tabs: a back arrow and the screen's name.
export function screenHeader(c: ThemeColors, title: string) {
  return {
    headerShown: true,
    title,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: "minimal" as const,
    headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
    contentStyle: { backgroundColor: c.background },
  };
}
