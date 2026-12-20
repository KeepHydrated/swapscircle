import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { listMyNotifications } from "./api.gen";
import { isBackendAvailable } from "./lovable-api";

// How many notifications the person has not seen yet: the number on the bell in the bottom bar.
let count = 0;
const listeners = new Set<() => void>();

export function setUnreadNotifications(next: number) {
  if (next === count) return;
  count = next;
  listeners.forEach((listener) => listener());
}

/** Asks the server again; a failed try keeps the number already showing. */
export async function refreshUnreadNotifications() {
  if (!isBackendAvailable()) return;
  try {
    setUnreadNotifications((await listMyNotifications()).unread);
  } catch {}
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The number for the bell, kept fresh on log in and each time the app comes back to the front. */
export function useUnreadNotifications(signedIn: boolean): number {
  useEffect(() => {
    if (!signedIn) {
      setUnreadNotifications(0);
      return;
    }
    void refreshUnreadNotifications();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshUnreadNotifications();
    });
    return () => sub.remove();
  }, [signedIn]);
  return useSyncExternalStore(
    subscribe,
    () => count,
    () => 0,
  );
}

/** What the bell shows for a count: nothing at zero, and "99+" past two digits. */
export const unreadBadge = (unread: number) => (unread <= 0 ? null : unread > 99 ? "99+" : String(unread));
