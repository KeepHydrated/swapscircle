import React, { useEffect, useState } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { Button } from '@/components/ui/button';
import { UserPlus, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { createFollowNotification } from '@/services/notificationService';
import { blockingService } from '@/services/blockingService';
import { followPerson, unfollowPerson } from '@/lib/follows';

interface FollowButtonProps {
  userId: string;
  onChange?: (following: boolean) => void;
}

// Follow or unfollow someone. It takes effect at once, with nothing for them to accept, and completes silently.
// Sample profiles have made-up IDs: following one only changes the button, nothing is saved.
const isRealId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

const FollowButton: React.FC<FollowButtonProps> = ({ userId, onChange }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      if (!user || !isRealId(userId)) return { following: false, blocked: false };
      const [mine, theirs, row] = await Promise.all([
        blockingService.isUserBlocked(userId),
        blockingService.isCurrentUserBlockedBy(userId),
        supabase.from('profile_follows').select('follower_id').eq('follower_id', user.id).eq('following_id', userId).limit(1),
      ]);
      return { following: !row.error && row.data.length > 0, blocked: mine || theirs };
    })()
      .then((state) => {
        if (cancelled) return;
        setFollowing(state.following);
        setBlocked(state.blocked);
      })
      .catch((error) => console.error('Error checking follow status:', error))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, user?.id]);

  // A profile can show this button more than once (page and sticky bar); they stay in step.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string; following: boolean }>).detail;
      if (detail?.userId === userId) setFollowing(detail.following);
    };
    window.addEventListener('follow-changed', handler);
    return () => window.removeEventListener('follow-changed', handler);
  }, [userId]);

  const toggle = async () => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (busy) return;
    const before = following;
    if (!isRealId(userId)) {
      setFollowing(!before);
      return;
    }
    setBusy(true);
    setFollowing(!before);
    try {
      if (before) {
        await unfollowPerson(user.id, userId);
      } else {
        await followPerson(user.id, userId);
        const { data: me } = await supabase.from('profiles').select('name, username').eq('id', user.id).maybeSingle();
        await createFollowNotification(userId, me?.username || me?.name || 'Someone', user.id);
      }
      window.dispatchEvent(new CustomEvent('follow-changed', { detail: { userId, following: !before } }));
      onChange?.(!before);
    } catch (error) {
      console.error('Error changing follow:', error);
      setFollowing(before);
      toast.error(before ? 'Failed to unfollow' : 'Failed to follow');
    } finally {
      setBusy(false);
    }
  };

  // Nobody follows themselves, and there is no Follow across a block.
  if (blocked || user?.id === userId) return null;
  if (loading) {
    return (
      <Button disabled variant="outline">
        Loading...
      </Button>
    );
  }
  return (
    <Button data-testid="follow-button" variant={following ? 'secondary' : 'default'} onClick={toggle} disabled={busy} aria-pressed={following}>
      {following ? <UserCheck className="mr-2 h-4 w-4" /> : <UserPlus className="mr-2 h-4 w-4" />}
      {following ? 'Following' : 'Follow'}
    </Button>
  );
};

export default FollowButton;
