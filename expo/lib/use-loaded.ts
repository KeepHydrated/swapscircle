import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { isBackendAvailable } from "./lovable-api";

export type Loaded<T> = { status: "loading" | "failed" | "unavailable" } | { status: "ready"; data: T };

// Loads a screen's data each time the screen comes into view, keeping what is shown while it reloads.
export function useLoaded<T>(load: () => Promise<T>, enabled: boolean): { state: Loaded<T>; reload: () => Promise<void> } {
  const [state, setState] = useState<Loaded<T>>({ status: "loading" });
  const request = useRef(0);
  const reload = useCallback(async () => {
    if (!enabled) return;
    if (!isBackendAvailable()) {
      setState({ status: "unavailable" });
      return;
    }
    const id = ++request.current;
    try {
      const data = await load();
      if (id === request.current) setState({ status: "ready", data });
    } catch {
      if (id === request.current) setState((current) => (current.status === "ready" ? current : { status: "failed" }));
    }
  }, [load, enabled]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return { state, reload };
}
