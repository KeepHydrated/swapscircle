import { useNavigation } from "expo-router";
import { useEffect, type RefObject } from "react";
import type { FlatListInstance } from "react-native";

type TabNavigation = { addListener: (event: "tabPress", listener: () => void) => () => void; isFocused: () => boolean };

/** Tapping a page's own icon in the bottom bar puts its list back at the top at once, with no scrolling animation. */
export function useJumpToTop(list: RefObject<FlatListInstance | null>) {
  const navigation = useNavigation() as unknown as TabNavigation;
  useEffect(
    () =>
      navigation.addListener("tabPress", () => {
        // Only a second tap on the page already showing; a tap that switches pages leaves its place alone.
        if (navigation.isFocused()) list.current?.scrollToOffset({ offset: 0, animated: false });
      }),
    [navigation, list],
  );
}
