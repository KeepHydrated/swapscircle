import React, { useCallback, useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useNavigate } from '@/lib/router-compat';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';
import { fetchFollowPeople, followPerson, unfollowPerson, type FollowPerson } from '@/lib/follows';

interface FollowTabProps {
  // Fixed people for the demo profile; a real profile loads the signed-in person's own lists.
  demo?: { following: FollowPerson[]; followers: FollowPerson[] };
  onChanged?: () => void;
}

// Your own profile's Following tab: the people you follow, then the people who follow you.
const FollowTab: React.FC<FollowTabProps> = ({ demo, onChanged }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [following, setFollowing] = useState<FollowPerson[]>(demo?.following ?? []);
  const [followers, setFollowers] = useState<FollowPerson[]>(demo?.followers ?? []);
  const [loading, setLoading] = useState(!demo);

  const load = useCallback(async () => {
    if (demo || !user) return;
    try {
      const [mine, theirs] = await Promise.all([fetchFollowPeople(user.id, 'following'), fetchFollowPeople(user.id, 'followers')]);
      setFollowing(mine);
      setFollowers(theirs);
    } catch (error) {
      console.error('Error loading follows:', error);
    } finally {
      setLoading(false);
    }
  }, [demo, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const change = async (person: FollowPerson, follow: boolean) => {
    if (demo || !user) return;
    try {
      await (follow ? followPerson : unfollowPerson)(user.id, person.id);
      await load();
      onChanged?.();
    } catch (error) {
      console.error('Error changing follow:', error);
      toast.error(follow ? 'Failed to follow' : 'Failed to unfollow');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <div className="animate-spin h-10 w-10 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  const followingIds = new Set(following.map((person) => person.id));
  const list = (people: FollowPerson[], empty: string, action: (person: FollowPerson) => React.ReactNode) =>
    people.length === 0 ? (
      <p className="py-4 text-muted-foreground">{empty}</p>
    ) : (
      <ul className="divide-y divide-border">
        {people.map((person) => (
          <li key={person.id} data-testid="follow-row" className="flex items-center gap-3 py-3">
            <button
              type="button"
              disabled={Boolean(demo)}
              onClick={() => navigate(`/other-person-profile?userId=${person.id}`)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left enabled:hover:opacity-70"
            >
              <Avatar className="h-12 w-12 shrink-0">
                <AvatarImage src={person.avatarUrl ?? undefined} alt="" />
                <AvatarFallback>{person.name.charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 flex-1 truncate font-medium text-foreground">{person.name}</span>
            </button>
            {action(person)}
          </li>
        ))}
      </ul>
    );

  return (
    <div className="space-y-8">
      <div>
        <h3 className="mb-2 text-lg font-semibold">Following ({following.length})</h3>
        {list(following, "You're not following anyone yet.", (person) =>
          demo ? null : (
            <Button variant="secondary" size="sm" className="shrink-0" onClick={() => void change(person, false)}>
              Following
            </Button>
          ),
        )}
      </div>
      <div>
        <h3 className="mb-2 text-lg font-semibold">Followers ({followers.length})</h3>
        {list(followers, 'No followers yet.', (person) =>
          demo || followingIds.has(person.id) ? null : (
            <Button size="sm" className="shrink-0" onClick={() => void change(person, true)}>
              Follow back
            </Button>
          ),
        )}
      </div>
    </div>
  );
};

export default FollowTab;
