import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { isOwnItem } from "@/lib/api-schemas/item";
import { apiError } from "@/lib/api-route";

// The people who liked a listing, newest first. Only the listing's owner may see who they are;
// everyone else gets the number alone, from the public totals.
export async function likerIdsOf(supabase: SupabaseClient<Database>, itemId: string, viewerId: string): Promise<string[]> {
  const item = await supabase.from("items").select("user_id").eq("id", itemId).maybeSingle();
  if (item.error) throw item.error;
  if (!item.data) throw apiError(404, "Listing not found");
  if (!isOwnItem(item.data.user_id, viewerId)) throw apiError(403, "Only the owner can see who liked a listing");
  const { data, error } = await supabase
    .from("liked_items")
    .select("user_id")
    .eq("item_id", itemId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return [...new Set(data.map((row) => row.user_id).filter((id) => id !== viewerId))];
}
