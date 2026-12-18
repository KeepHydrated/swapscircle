// The list a listing was opened from, so its page can swipe on to the neighbours in the same order.
let trail: string[] = [];

export function setItemTrail(ids: readonly string[]) {
  trail = [...new Set(ids)];
}

/** The listings to swipe through from this one: its list, or just itself when it was opened another way. */
export function itemTrail(id: string): string[] {
  return trail.includes(id) ? trail : [id];
}
