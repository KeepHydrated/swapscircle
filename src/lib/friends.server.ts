import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

// Friends as the phone lists them: each person's public name and picture, sorted by name.
export async function friendProfiles(supabase: SupabaseClient<Database>, ids: string[], preserveOrder = false) {
  if (ids.length === 0) return [];
  const profiles = await supabase.from("public_profiles").select("id, username, name, avatar_url").in("id", ids);
  if (profiles.error) throw profiles.error;
  const byId = new Map(profiles.data.map((profile) => [profile.id, profile]));
  const people = ids
    .map((id) => {
      const profile = byId.get(id);
      return {
        userId: id,
        name: profile?.username || profile?.name || "SwapsCircle member",
        avatarUrl: profile?.avatar_url ?? null,
      };
    });
  return preserveOrder ? people : people.sort((a, b) => a.name.localeCompare(b.name));
}

// Another person's accepted friends. Friend requests are private to the two people in them,
// so this goes through a database function that returns accepted friendships only, to signed-in callers only.
export async function friendIdsOf(supabase: SupabaseClient<Database>, userId: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("get_user_friend_ids", { target_user: userId });
  if (error) throw error;
  return [...new Set((data ?? []).filter((id): id is string => Boolean(id) && id !== userId))];
}
