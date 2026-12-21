/**
 * Wraps an async action so a second call made while the first is still running does nothing.
 * Used for submit buttons: several quick clicks must save once, not once per click.
 */
export function singleFlight(action: () => Promise<void>): () => Promise<void> {
  let running = false;
  return async () => {
    if (running) return;
    running = true;
    try {
      await action();
    } finally {
      running = false;
    }
  };
}
