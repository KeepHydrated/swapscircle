import { router, usePathname, useRootNavigationState } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

import { tabs } from "@/lib/tabs";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

const BAR_HEIGHT = 62;

const tabPath = (name: string) => (name === "index" ? "/" : `/${name}`);
// The tab pages draw their own bar, and logging in has nowhere else to go yet.
const WITHOUT_BAR = new Set([...tabs.map((tab) => tabPath(tab.name)), "/login"]);

type NavState = { index?: number; routes?: { name: string; state?: NavState }[] };

/**
 * Wraps the app's pages: a page opened over the tabs (a listing, a chat, Settings) keeps the tab bar under it, so
 * any main place is one tap away instead of several steps back. The bar owns the bottom safe area while it shows.
 */
export function PageTabBar({ children }: { children: ReactNode }) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const show = !WITHOUT_BAR.has(usePathname());
  // The tab the page was opened from stays marked.
  const root = useRootNavigationState() as NavState | undefined;
  const tabState = root?.routes?.find((route) => route.name === "(tabs)")?.state;
  const current = tabState?.routes?.[tabState.index ?? 0]?.name ?? "index";

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ flex: 1 }}>
        <SafeAreaInsetsContext value={show ? { ...insets, bottom: 0 } : insets}>{children}</SafeAreaInsetsContext>
      </View>
      {show ? (
        <View testID="page-tab-bar" style={{ alignItems: "center", paddingTop: 8, paddingBottom: 16 + insets.bottom, paddingHorizontal: 20 }}>
          <View
            accessibilityRole="tablist"
            style={[
              {
                flexDirection: "row",
                height: BAR_HEIGHT,
                padding: 4,
                gap: 2,
                maxWidth: "100%",
                borderRadius: BAR_HEIGHT / 2,
                backgroundColor: c.card,
                borderWidth: 0.5,
                borderColor: c.border,
              },
              Platform.OS === "web" ? ({ boxShadow: dark ? "0 8px 28px rgba(0,0,0,0.45)" : "0 8px 28px rgba(0,0,0,0.12)" } as object) : null,
            ]}
          >
            {tabs.map((tab) => {
              const selected = tab.name === current;
              return (
                <Pressable
                  key={tab.name}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={tab.title}
                  onPress={() => router.dismissTo(tabPath(tab.name) as never)}
                  className={`min-h-[44px] flex-1 items-center justify-center active:opacity-60 ${selected ? "bg-secondary" : ""}`}
                  style={{ minWidth: 56, maxWidth: 76, borderRadius: (BAR_HEIGHT - 8) / 2 }}
                >
                  <SymbolView
                    name={{ ios: selected ? tab.sf.selected : tab.sf.default, android: tab.md, web: tab.web }}
                    tintColor={selected ? c.primary : c.foreground}
                    size={24}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}
