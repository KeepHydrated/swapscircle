import { useEffect, useState } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/context/AuthContext';
import { fetchFollowPeople, type FollowPerson } from '@/lib/follows';
import { isProfileId } from '@/lib/profile-url';
import { myFriends } from '@/data/mockMyFriends';

// Made-up people shown only on sample profiles (made-up IDs); a real profile always loads its real lists.
const SAMPLE_FOLLOWERS: FollowPerson[] = myFriends.map((friend) => ({ id: friend.id, name: friend.name, avatarUrl: friend.avatar }));

export type FollowKind = 'followers' | 'following';

interface FollowSheetProps {
  userId: string;
  kind: FollowKind | null;
  onClose: () => void;
}

// A person's followers, or the people they follow, in a side panel over their profile; each one opens that person's profile.
const FollowSheet = ({ userId, kind, onClose }: FollowSheetProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [people, setPeople] = useState<FollowPerson[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState<FollowKind>('followers');
  const sample = !isProfileId(userId);

  useEffect(() => {
    if (!kind) return;
    let cancelled = false;
    setShown(kind);
    setPeople(null);
    setFailed(false);
    if (!isProfileId(userId)) {
      setPeople(kind === 'followers' ? SAMPLE_FOLLOWERS : []);
      return;
    }
    fetchFollowPeople(userId, kind)
      .then((rows) => { if (!cancelled) setPeople(rows); })
      .catch((error) => {
        console.error('Error loading follows:', error);
        if (!cancelled) setFailed(true);
      });
    return () => { cancelled = true; };
  }, [kind, userId]);

  const openPerson = (id: string) => {
    onClose();
    navigate(id === user?.id ? '/profile' : `/other-person-profile?userId=${id}`);
  };
  const title = shown === 'followers' ? 'Followers' : 'Following';

  return (
    <Sheet open={kind !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent
        side="right"
        overlayClassName="z-[10000]"
        className="z-[10000] flex w-full flex-col overflow-hidden bg-background px-0 pb-0 sm:max-w-[400px]"
      >
        <SheetTitle className="px-6">{title}</SheetTitle>
        <SheetDescription className="sr-only">
          {shown === 'followers' ? 'People who follow this person' : 'People this person follows'}
        </SheetDescription>
        <div className="mt-4 flex-1 overflow-y-auto px-6 pb-6" data-testid="follow-list">
          {failed ? (
            <p className="text-sm text-muted-foreground">{title} didn't load. Close this and try again.</p>
          ) : people === null ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : people.length === 0 ? (
            <p className="text-sm text-muted-foreground">{shown === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</p>
          ) : (
            <ul className="divide-y divide-border">
              {people.map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    data-testid="follow-row"
                    disabled={sample}
                    onClick={() => openPerson(person.id)}
                    className="flex w-full items-center gap-3 py-3 text-left enabled:hover:opacity-70"
                  >
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={person.avatarUrl ?? undefined} alt="" />
                      <AvatarFallback>{person.name.charAt(0).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{person.name}</span>
                    {sample && (
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Sample</span>
                    )}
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

export default FollowSheet;
