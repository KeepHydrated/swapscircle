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

// Sample avatar URLs to use as fallbacks
const SAMPLE_AVATARS = [
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
] as const;

// Sample profiles with real images for when no database data exists
const SAMPLE_PROFILES: UserProfile[] = [
  {
    id: 'sample-1',
    name: 'Sarah Johnson',
    username: 'sarahj',
    avatar_url: SAMPLE_AVATARS[0],
    location: 'Brooklyn, NY',
    bio: 'Vintage collector & plant lover',
  },
  {
    id: 'sample-2',
    name: 'Marcus Chen',
    username: 'marcusc',
    avatar_url: SAMPLE_AVATARS[1],
    location: 'San Francisco, CA',
    bio: 'Tech enthusiast, vinyl records',
  },
  {
    id: 'sample-3',
    name: 'Emma Wilson',
    username: 'emmaw',
    avatar_url: SAMPLE_AVATARS[2],
    location: 'Austin, TX',
    bio: 'Books, art & handmade crafts',
  },
  {
    id: 'sample-4',
    name: 'James Miller',
    username: 'jamesm',
    avatar_url: SAMPLE_AVATARS[3],
    location: 'Seattle, WA',
    bio: 'Outdoor gear & camera equipment',
  },
  {
    id: 'sample-5',
    name: 'Olivia Brown',
    username: 'oliviab',
    avatar_url: SAMPLE_AVATARS[4],
    location: 'Denver, CO',
    bio: 'Fashion & sustainable living',
  },
  {
    id: 'sample-6',
    name: 'David Kim',
    username: 'davidk',
    avatar_url: SAMPLE_AVATARS[5],
    location: 'Portland, OR',
    bio: 'Music gear & coffee enthusiast',
  },
];

// Helper to get a consistent sample avatar based on profile id
const getSampleAvatar = (profileId: string, index: number): string => {
  // Use a hash of the profile ID to get a consistent avatar
  const hash = profileId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return SAMPLE_AVATARS[(hash + index) % SAMPLE_AVATARS.length] ?? SAMPLE_AVATARS[0];
};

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
      const { data, error } = await supabase
        .from('profiles')
        .select('id, name, username, avatar_url, location, bio')
        .neq('id', user?.id || '')
        .limit(6);

      if (error) throw error;
      
      // Use sample profiles if no real data exists
      if (!data || data.length === 0) {
        setProfiles(SAMPLE_PROFILES);
      } else {
        // Enhance profiles with sample avatars if they don't have one
        const enhancedProfiles = data.map((profile, index) => ({
          ...profile,
          avatar_url: profile.avatar_url || getSampleAvatar(profile.id, index),
        }));
        setProfiles(enhancedProfiles);
      }

      // Who the user already follows
      if (user && data && data.length > 0) {
        const profileIds = data.map(p => p.id);
        const followingIds = await fetchFollowingIds(user.id);
        setExistingFriends(new Set(followingIds.filter((id) => profileIds.includes(id))));
      }
    } catch (error) {
      console.error('Error fetching recommended friends:', error);
      // Fallback to sample profiles on error
      setProfiles(SAMPLE_PROFILES);
    } finally {
      setLoading(false);
    }
  };

  // Follow or unfollow with one click: it takes effect at once and completes silently.
  // Sample people have made-up IDs, so following one only changes the button.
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
    if (profileId.startsWith('sample-')) return;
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
                {profile.username && profile.name !== profile.username && (
                  <p className="text-xs text-muted-foreground">@{profile.username}</p>
                )}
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
