import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme } from "nativewind";

// The look the person picked in Settings; "system" follows the phone.
export type Appearance = "system" | "light" | "dark";

const KEY = "appearance";

export function isAppearance(value: unknown): value is Appearance {
  return value === "system" || value === "light" || value === "dark";
}

function apply(next: Appearance) {
  colorScheme.set(next);
}

/** Applies the saved choice on launch; without one the app keeps following the phone. */
export async function restoreAppearance() {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (isAppearance(saved) && saved !== "system") apply(saved);
  } catch {
    // Storage unavailable: keep following the phone.
  }
}

export function setAppearance(next: Appearance) {
  apply(next);
  void AsyncStorage.setItem(KEY, next).catch(() => {});
}
