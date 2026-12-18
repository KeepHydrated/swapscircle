import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme } from "nativewind";
import { useSyncExternalStore } from "react";

// The look the person picked in Settings; "system" follows the phone.
export type Appearance = "system" | "light" | "dark";

const KEY = "appearance";
let current: Appearance = "system";
const listeners = new Set<() => void>();

export function isAppearance(value: unknown): value is Appearance {
  return value === "system" || value === "light" || value === "dark";
}

function apply(next: Appearance) {
  current = next;
  colorScheme.set(next);
  listeners.forEach((listener) => listener());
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

export function useAppearance(): Appearance {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => current,
  );
}
