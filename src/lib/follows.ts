import { supabase } from '@/integrations/supabase/client';
import { createFollowNotification } from '@/services/notificationService';

export interface FollowPerson {
  id: string;
  name: string;
  avatarUrl: string | null;
}

// The people the signed-in person follows; an empty list when signed out.
export async function fetchFollowingIds(userId: string | null | undefined): Promise<string[]> {
  if (!userId) return [];
  const { data, error } = await supabase.from('profile_follows').select('following_id').eq('follower_id', userId).limit(1000);
  if (error) throw error;
  return data.map((row) => row.following_id);
}

// How many people follow someone, and how many they follow.
export async function fetchFollowCounts(userId: string): Promise<{ followers: number; following: number }> {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return { followers: 0, following: 0 };
  const [followers, following] = await Promise.all([
    supabase.from('profile_follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId),
    supabase.from('profile_follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', userId),
  ]);
  if (followers.error) throw followers.error;
  if (following.error) throw following.error;
  return { followers: followers.count ?? 0, following: following.count ?? 0 };
}

// Someone's followers, or the people they follow, newest first, with each person's public name and picture.
export async function fetchFollowPeople(userId: string, kind: 'followers' | 'following'): Promise<FollowPerson[]> {
  // Sample profiles have made-up IDs and nobody to list.
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return [];
  const rows =
    kind === 'followers'
      ? await supabase.from('profile_follows').select('follower_id, following_id').eq('following_id', userId).order('created_at', { ascending: false }).limit(1000)
      : await supabase.from('profile_follows').select('follower_id, following_id').eq('follower_id', userId).order('created_at', { ascending: false }).limit(1000);
  if (rows.error) throw rows.error;
  const ids = rows.data.map((row) => (kind === 'followers' ? row.follower_id : row.following_id));
  if (ids.length === 0) return [];
  const profiles = await supabase.from('public_profiles').select('id, username, name, avatar_url').in('id', ids);
  if (profiles.error) throw profiles.error;
  const byId = new Map(profiles.data.map((profile) => [profile.id, profile]));
  return ids.map((id) => {
    const profile = byId.get(id);
    return { id, name: profile?.username || profile?.name || 'SwapsCircle member', avatarUrl: profile?.avatar_url ?? null };
  });
}

export async function followPerson(me: string, other: string): Promise<boolean> {
  const { error } = await supabase.from('profile_follows').insert({ follower_id: me, following_id: other });
  // Following someone already followed changes nothing.
  if (error) {
    if (error.code === '23505') return false;
    throw error;
  }
  // All website entry points notify only for a new follow, never for a stale button.
  try {
    const { data: profile } = await supabase.from('profiles').select('name, username').eq('id', me).maybeSingle();
    await createFollowNotification(other, profile?.username || profile?.name || 'Someone', me);
  } catch (notificationError) {
    console.error('Follow notification failed', notificationError);
  }
  return true;
}

export async function unfollowPerson(me: string, other: string): Promise<void> {
  const { error } = await supabase.from('profile_follows').delete().eq('follower_id', me).eq('following_id', other);
  if (error) throw error;
}
