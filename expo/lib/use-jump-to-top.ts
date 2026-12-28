import { useNavigation, useRoute } from "expo-router";
import { useEffect, type RefObject } from "react";
import type { FlatListInstance } from "react-native";

type TabNavigation = {
  addListener: (event: "tabPress" | "blur", listener: () => void) => () => void;
  isFocused: () => boolean;
  getState?: () => { index: number; routes: { key: string }[] } | undefined;
};

/**
 * A page in the bottom bar opens at the top: tapping its own icon puts its list back at the top at once, and so
 * does switching to another page in the bar. Opening an item or a chat and coming back keeps the place.
 */
export function useJumpToTop(list: RefObject<FlatListInstance | null>) {
  const navigation = useNavigation() as unknown as TabNavigation;
  const key = useRoute().key;
  useEffect(() => {
    const top = () => list.current?.scrollToOffset({ offset: 0, animated: false });
    const pressed = navigation.addListener("tabPress", () => {
      // Only a second tap on the page already showing.
      if (navigation.isFocused()) top();
    });
    const left = navigation.addListener("blur", () => {
      // Another page in the bar took over, rather than a screen opening on top of this one.
      const state = navigation.getState?.();
      const active = state?.routes[state.index]?.key;
      if (active !== undefined && active !== key) top();
    });
    return () => {
      pressed();
      left();
    };
  }, [navigation, list, key]);
}
