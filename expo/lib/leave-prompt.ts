import { useSyncExternalStore } from "react";

// Asked once a person walks away from an item they were filling in: keep it as a draft, or drop it.
export type LeaveQuestion = {
  /** Saves the draft; resolves to what went wrong in plain words, or null when it was saved. */
  save: () => Promise<string | null>;
  discard: () => void;
};

let current: LeaveQuestion | null = null;
const listeners = new Set<() => void>();
const publish = (next: LeaveQuestion | null) => {
  current = next;
  for (const notify of listeners) notify();
};

export const askToSaveDraft = (question: LeaveQuestion) => publish(question);
export const closeLeaveQuestion = () => publish(null);

export function useLeaveQuestion(): LeaveQuestion | null {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    () => current,
    () => current,
  );
}
