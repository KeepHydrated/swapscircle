import { useEffect, useState } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';

interface FriendRow {
  id: string;
  name: string;
  avatarUrl: string | null;
}

interface FriendsSheetProps {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// A person's accepted friends in a side panel over their profile; each one opens that friend's profile.
const FriendsSheet = ({ userId, open, onOpenChange }: FriendsSheetProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [friends, setFriends] = useState<FriendRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setFriends(null);
    setFailed(false);
    (async () => {
      const ids = await supabase.rpc('get_user_friend_ids', { target_user: userId });
      if (ids.error) throw ids.error;
      const unique = [...new Set((ids.data ?? []).filter((id) => id && id !== userId))];
      if (unique.length === 0) return [];
      const profiles = await supabase.from('public_profiles').select('id, username, name, avatar_url').in('id', unique);
      if (profiles.error) throw profiles.error;
      const byId = new Map(profiles.data.map((profile) => [profile.id, profile]));
      return unique
        .map((id) => {
          const profile = byId.get(id);
          return { id, name: profile?.username || profile?.name || 'SwapsCircle member', avatarUrl: profile?.avatar_url ?? null };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
    })()
      .then((rows) => { if (!cancelled) setFriends(rows); })
      .catch((error) => {
        console.error('Error loading friends:', error);
        if (!cancelled) setFailed(true);
      });
    return () => { cancelled = true; };
  }, [open, userId]);

  const openFriend = (id: string) => {
    onOpenChange(false);
    navigate(id === user?.id ? '/profile' : `/other-person-profile?userId=${id}`);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        overlayClassName="z-[10000]"
        className="z-[10000] flex w-full flex-col overflow-hidden bg-background px-0 pb-0 sm:max-w-[400px]"
      >
        <SheetTitle className="px-6">Friends</SheetTitle>
        <SheetDescription className="sr-only">This person's friends</SheetDescription>
        <div className="mt-4 flex-1 overflow-y-auto px-6 pb-6" data-testid="friends-list">
          {failed ? (
            <p className="text-sm text-muted-foreground">Friends didn't load. Close this and try again.</p>
          ) : friends === null ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : friends.length === 0 ? (
            <p className="text-sm text-muted-foreground">No friends yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {friends.map((friend) => (
                <li key={friend.id}>
                  <button
                    type="button"
                    data-testid="friend-row"
                    onClick={() => openFriend(friend.id)}
                    className="flex w-full items-center gap-3 py-3 text-left hover:opacity-70"
                  >
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={friend.avatarUrl ?? undefined} alt="" />
                      <AvatarFallback>{friend.name.charAt(0).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{friend.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default FriendsSheet;
