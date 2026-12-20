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

// Each person in a list with their standing: average rating, number of reviews and finished trades.
// Read in two batches for the whole list, never once per person.
export async function withStanding<T extends { userId: string }>(supabase: SupabaseClient<Database>, people: T[]) {
  if (people.length === 0) return [];
  const ids = people.map((person) => person.userId);
  const [reviews, trades] = await Promise.all([
    supabase.from("reviews").select("reviewee_id, rating").in("reviewee_id", ids).limit(10000),
    supabase.rpc("public_trade_counts", { p_user_ids: ids }),
  ]);
  if (reviews.error) throw reviews.error;
  if (trades.error) throw trades.error;
  const tradesOf = new Map(trades.data.map((row) => [row.user_id, Number(row.trades_completed)]));
  return people.map((person) => ({ ...person, ...standingOf(person.userId, reviews.data), tradesCompleted: tradesOf.get(person.userId) ?? 0 }));
}

// One person's average rating and number of reviews, from the reviews written about a list of people.
export function standingOf(userId: string, reviews: { reviewee_id: string | null; rating: number }[]) {
  const ratings = reviews.filter((review) => review.reviewee_id === userId).map((review) => review.rating);
  return {
    rating: ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
    reviewCount: ratings.length,
  };
}
