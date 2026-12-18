import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

// Which of the given listings the person liked; nobody signed in likes nothing.
export async function likedItemIds(
  supabase: SupabaseClient<Database>,
  userId: string | null,
  itemIds: string[],
): Promise<Set<string>> {
  if (!userId || itemIds.length === 0) return new Set();
  const { data, error } = await supabase.from("liked_items").select("item_id").eq("user_id", userId).in("item_id", itemIds);
  if (error) throw error;
  return new Set(data.map((like) => like.item_id));
}

// How many people liked each of the given listings: totals only, never who liked them.
export async function likeCounts(supabase: SupabaseClient<Database>, itemIds: string[]): Promise<Map<string, number>> {
  if (itemIds.length === 0) return new Map();
  const { data, error } = await supabase.from("item_like_totals").select("item_id, like_count").in("item_id", itemIds);
  if (error) throw error;
  return new Map(data.map((total) => [total.item_id, total.like_count]));
}
