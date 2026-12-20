import { useSyncExternalStore } from "react";

// Asked when a person starts to walk away from an item they were filling in: keep it as a draft, drop it, or stay.
export type LeaveQuestion = {
  /** Saves the draft; resolves to what went wrong in plain words, or null when it was saved. */
  save: () => Promise<string | null>;
  discard: () => void;
  /** Carries on to where the person was heading. */
  leave: () => void;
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
