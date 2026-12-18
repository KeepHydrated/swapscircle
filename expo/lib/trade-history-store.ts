import type { Trade } from "@/components/app/TradeParts";

// The finished trades the Trade history page last loaded, so the sheet opened from a row shows it at once.
let trades: Trade[] = [];

export function rememberTrades(next: Trade[]): void {
  trades = next;
}

export function rememberedTrade(id: string): Trade | undefined {
  return trades.find((trade) => trade.id === id);
}
