import { useSyncExternalStore } from "react";

// Likes changed on this phone since a list was loaded, so every card agrees with the heart the person just tapped.
const changed = new Map<string, boolean>();
const listeners = new Set<() => void>();

export function noteLiked(itemId: string, liked: boolean) {
  changed.set(itemId, liked);
  listeners.forEach((listener) => listener());
}

/** Signing out forgets them: the next person's likes are their own. */
export function forgetLikes() {
  changed.clear();
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Whether the listing is liked: the latest tap on this phone, else what the list loaded. */
export function useLiked(itemId: string, loaded: boolean): boolean {
  const local = useSyncExternalStore(
    subscribe,
    () => changed.get(itemId),
    () => undefined,
  );
  return local ?? loaded;
}
