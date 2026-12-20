import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

// A person's public name, picture and standing, read the way the website's listing page reads them:
// the public profile (no email), the reviews written about them, and their completed trades.
// Some older listings belong to people with no profile row: `withoutProfile` still returns their standing under a stand-in name.
// A person's public totals: finished trades, followers and people they follow. Counted by the database for everyone,
// signed out included, because the trades and follows behind them are only readable by the people involved.
export async function profileTotals(supabase: SupabaseClient<Database>, id: string) {
  const { data, error } = await supabase.rpc("public_profile_totals", { p_user_id: id });
  if (error) throw error;
  const row = data[0];
  return {
    tradesCompleted: Number(row?.trades_completed ?? 0),
    followerCount: Number(row?.follower_count ?? 0),
    followingCount: Number(row?.following_count ?? 0),
  };
}

export async function profileStanding(supabase: SupabaseClient<Database>, id: string, withoutProfile = false) {
  const [profile, reviews, trades] = await Promise.all([
    supabase.from("public_profiles").select("name, username, avatar_url, bio, created_at").eq("id", id).maybeSingle(),
    supabase.from("reviews").select("rating").eq("reviewee_id", id),
    profileTotals(supabase, id),
  ]);
  if (profile.error) throw profile.error;
  if (reviews.error) throw reviews.error;
  if (!profile.data && !withoutProfile) return null;
  const ratings = reviews.data.map((review) => review.rating);
  const joined = profile.data?.created_at ? new Date(profile.data.created_at).getFullYear() : Number.NaN;
  return {
    name: profile.data?.username || profile.data?.name || "SwapsCircle member",
    avatarUrl: profile.data?.avatar_url ?? null,
    bio: profile.data?.bio ?? null,
    memberSince: Number.isNaN(joined) ? null : joined,
    tradesCompleted: trades.tradesCompleted,
    rating: ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
    reviewCount: ratings.length,
  };
}
