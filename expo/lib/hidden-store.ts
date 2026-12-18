import { useMemo, useSyncExternalStore } from "react";

// Listings hidden on this phone since a list was loaded, so they leave every list at once.
let hidden: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

export function noteHidden(itemId: string, on: boolean) {
  const next = new Set(hidden);
  if (on) next.add(itemId);
  else next.delete(itemId);
  hidden = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const none: ReadonlySet<string> = new Set();

/** The loaded listings without the ones hidden since. */
export function useShown<T extends { id: string }>(items: readonly T[]): T[] {
  const ids = useSyncExternalStore(
    subscribe,
    () => hidden,
    () => none,
  );
  return useMemo(() => items.filter((item) => !ids.has(item.id)), [items, ids]);
}
