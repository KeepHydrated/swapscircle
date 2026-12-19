import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { followStateIn } from "@/lib/api-schemas/profile";

type Client = SupabaseClient<Database>;

// Shared by current and legacy phone actions; duplicate attempts never send a second notice.
export async function insertFollow(supabase: Client, me: string, other: string): Promise<boolean> {
  const { error } = await supabase.from("profile_follows").insert({ follower_id: me, following_id: other });
  if (error) {
    if (error.code === "23505") return false;
    throw error;
  }
  await notifyFollow(supabase, me, other);
  return true;
}

// The people who follow someone, newest first.
export async function followerIdsOf(supabase: Client, userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("profile_follows")
    .select("follower_id")
    .eq("following_id", userId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data.map((row) => row.follower_id);
}

// The people someone follows, newest first.
export async function followingIdsOf(supabase: Client, userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("profile_follows")
    .select("following_id")
    .eq("follower_id", userId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data.map((row) => row.following_id);
}

// How many people follow someone, and how many they follow.
export async function followCounts(supabase: Client, userId: string): Promise<{ followerCount: number; followingCount: number }> {
  const [followers, following] = await Promise.all([
    supabase.from("profile_follows").select("follower_id", { count: "exact", head: true }).eq("following_id", userId),
    supabase.from("profile_follows").select("following_id", { count: "exact", head: true }).eq("follower_id", userId),
  ]);
  if (followers.error) throw followers.error;
  if (following.error) throw following.error;
  return { followerCount: followers.count ?? 0, followingCount: following.count ?? 0 };
}

// Whether one person follows another.
export async function isFollowing(supabase: Client, me: string, other: string): Promise<boolean> {
  const { data, error } = await supabase.from("profile_follows").select("follower_id").eq("follower_id", me).eq("following_id", other).limit(1);
  if (error) throw error;
  return data.length > 0;
}

// The people in a followers or following list, each marked with whether the caller follows them.
export async function withFollowState<T extends { userId: string }>(supabase: Client, me: string, people: T[]) {
  if (people.length === 0) return [];
  const { data, error } = await supabase
    .from("profile_follows")
    .select("following_id")
    .eq("follower_id", me)
    .in("following_id", people.map((person) => person.userId));
  if (error) throw error;
  const followed = new Set(data.map((row) => row.following_id));
  return people.map((person) => ({ ...person, following: followStateIn(me, person.userId, followed) }));
}

// Tells someone they have a new follower. A failed notice never fails the follow.
export async function notifyFollow(supabase: Client, me: string, other: string) {
  try {
    const profile = await supabase.from("profiles").select("name, username").eq("id", me).maybeSingle();
    const name = profile.data?.username || profile.data?.name || "Someone";
    const { error } = await supabase.rpc("notify_user", {
      p_user_id: other,
      p_type: "comment",
      p_reference_id: me,
      p_message: `New follower: ${name} started following you.`,
      p_action_taken: "follower",
    });
    if (error) console.error("Follow notification failed", error);
  } catch (error) {
    console.error("Follow notification failed", error);
  }
}
