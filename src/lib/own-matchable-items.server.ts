import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import type { MatchSide } from "@/lib/api-schemas/match";
import { tradeItemIds } from "@/lib/api-schemas/trade";

export const MATCH_COLUMNS =
  "id, user_id, name, description, image_url, image_urls, category, condition, price_range_min, price_range_max, looking_for_categories, looking_for_conditions, looking_for_description, looking_for_price_ranges";

export interface OwnMatchable extends MatchSide {
  id: string;
  image_url: string | null;
  image_urls: string[] | null;
}

// What Browse needs to mark a listing as a match: the person's own listings that are free to trade,
// the listings tied up in one of their trades, and the people blocked either way.
export async function ownMatchableItems(supabase: SupabaseClient<Database>, userId: string) {
  const [mine, blocked, trades] = await Promise.all([
    supabase
      .from("items")
      .select(MATCH_COLUMNS)
      .eq("user_id", userId)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("blocked_users").select("blocker_id, blocked_id").or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`).limit(1000),
    supabase
      .from("trade_conversations")
      .select("requester_item_id, owner_item_id, requester_item_ids, owner_item_ids")
      .in("status", ["pending", "accepted", "in_progress"])
      .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
      .limit(500),
  ]);
  if (mine.error) throw mine.error;
  if (blocked.error) throw blocked.error;
  if (trades.error) throw trades.error;
  const inTrade = new Set(
    trades.data.flatMap((row) => [
      ...tradeItemIds(row.requester_item_ids, row.requester_item_id),
      ...tradeItemIds(row.owner_item_ids, row.owner_item_id),
    ]),
  );
  return {
    myItems: mine.data.filter((item) => !inTrade.has(item.id)) as OwnMatchable[],
    inTrade,
    blockedIds: new Set(blocked.data.flatMap((row) => [row.blocker_id, row.blocked_id])),
  };
}
