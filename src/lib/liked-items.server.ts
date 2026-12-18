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
