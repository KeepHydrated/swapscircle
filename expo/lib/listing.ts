// How a listing's value range reads: "$300–400", "$300", or nothing when its owner set none.
export function valueRange(min: number | null, max: number | null): string | null {
  const low = min ?? max;
  const high = max ?? min;
  if (low === null || high === null) return null;
  const money = (n: number) => Math.round(n).toLocaleString("en-US");
  return low === high ? `$${money(low)}` : `$${money(low)}–${money(high)}`;
}

// The first two things an owner wants back, then how many more.
export function wantsLine(wants: string[]): string | null {
  if (wants.length === 0) return null;
  const shown = wants.slice(0, 2).join(", ");
  return wants.length > 2 ? `${shown} +${wants.length - 2}` : shown;
}
