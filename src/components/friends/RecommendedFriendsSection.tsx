import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { fetchFollowingIds, followPerson, unfollowPerson } from '@/lib/follows';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from '@/lib/router-compat';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';
import ProfileHoverCard from '@/components/profile/ProfileHoverCard';

interface UserProfile {
  id: string;
  name: string | null;
  username: string | null;
  avatar_url: string;
  location: string | null;
  bio: string | null;
}

export const RecommendedFriendsSection = () => {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [existingFriends, setExistingFriends] = useState<Set<string>>(new Set());
  const busyIds = useRef(new Set<string>());
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchRecommendedFriends();
  }, [user]);

  const fetchRecommendedFriends = async () => {
    try {
      let query = supabase
        .from('public_profiles')
        .select('id, name, username, avatar_url, location, bio')
        .limit(6);
      if (user) query = query.neq('id', user.id);
      const { data, error } = await query;

      if (error) throw error;
      
      const people = (data ?? []).flatMap((profile) => (profile.id ? [{ ...profile, id: profile.id, avatar_url: profile.avatar_url ?? '' }] : []));
      setProfiles(people);

      // Who the user already follows
      if (user && people.length > 0) {
        const profileIds = people.map(p => p.id);
        const followingIds = await fetchFollowingIds(user.id);
        setExistingFriends(new Set(followingIds.filter((id) => profileIds.includes(id))));
      }
    } catch (error) {
      console.error('Error fetching recommended friends:', error);
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  };

  // Follow or unfollow with one click: it takes effect at once and completes silently.
  const handleToggleFollow = async (profileId: string) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (busyIds.current.has(profileId)) return;
    const wasFollowing = existingFriends.has(profileId);
    const setFollowing = (following: boolean) =>
      setExistingFriends(prev => {
        const next = new Set(prev);
        if (following) next.add(profileId); else next.delete(profileId);
        return next;
      });
    setFollowing(!wasFollowing);
    busyIds.current.add(profileId);
    try {
      if (wasFollowing) await unfollowPerson(user.id, profileId);
      else await followPerson(user.id, profileId);
      window.dispatchEvent(new CustomEvent('follow-changed', { detail: { userId: profileId, following: !wasFollowing } }));
    } catch (error) {
      console.error('Error changing follow:', error);
      setFollowing(wasFollowing);
      toast({
        title: "Error",
        description: wasFollowing ? "Failed to unfollow. Please try again." : "Failed to follow. Please try again.",
        variant: "destructive",
      });
    } finally {
      busyIds.current.delete(profileId);
    }
  };

  if (loading) {
    return (
      <div className="w-full">
        <div className="h-8 w-64 bg-muted animate-pulse rounded mb-2" />
        <div className="h-4 w-96 bg-muted animate-pulse rounded mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (profiles.length === 0) {
    return (
      <div className="w-full">
        <h2 className="text-xl font-bold mb-4 text-foreground">People to Follow</h2>
        <p className="text-muted-foreground">No recommendations available at the moment.</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-4">
        <h2 className="text-xl font-bold text-foreground">People to Follow</h2>
      </div>
      
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-16">
          {profiles.map((profile, index) => (
            <div key={profile.id} className="flex-shrink-0">
              <div className="py-2">
              <div className="flex flex-col items-center">
                <ProfileHoverCard userId={profile.id} showRating align="center" className="flex flex-col items-center">
                <div className="relative">
                  <Avatar 
                    className="w-20 h-20 mb-1 cursor-pointer"
                    onClick={() => navigate(`/other-person-profile?userId=${profile.id}`)}
                  >
                    <AvatarImage src={profile.avatar_url} alt={profile.name ?? undefined} />
                    <AvatarFallback className="text-xl">
                      {profile.name?.charAt(0) || profile.username?.charAt(0) || '?'}
                    </AvatarFallback>
                  </Avatar>
                </div>
                <h3 
                  className="font-semibold text-lg text-foreground text-center cursor-pointer"
                  onClick={() => navigate(`/other-person-profile?userId=${profile.id}`)}
                >
                  {profile.name || profile.username}
                </h3>
                </ProfileHoverCard>
                <Button
                  size="sm"
                  variant={existingFriends.has(profile.id) ? 'secondary' : 'default'}
                  className="mt-2 h-8 rounded-full px-4"
                  data-testid="recommended-follow"
                  aria-pressed={existingFriends.has(profile.id)}
                  onClick={() => handleToggleFollow(profile.id)}
                >
                  {existingFriends.has(profile.id) ? 'Following' : 'Follow'}
                </Button>
              </div>

              {profile.bio && (
                <p className="mt-2 text-sm text-muted-foreground text-center line-clamp-2">
                  {profile.bio}
                </p>
              )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
