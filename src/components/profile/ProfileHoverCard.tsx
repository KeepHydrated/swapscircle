import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, MapPin, Star } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Link } from '@/lib/router-compat';

interface ProfileHoverCardProps {
  userId?: string | null | undefined;
  name: string;
  avatarUrl?: string | null | undefined;
  rating: number;
  reviewCount: number;
  children: React.ReactNode;
}

const plural = (n: number, word: string) => `${word}${n === 1 ? '' : 's'}`;

/** Loads only what the public profile page itself shows, and only once the card first opens. */
async function loadPreview(userId: string) {
  const [profile, totals, items] = await Promise.all([
    supabase.from('public_profiles').select('bio, location, show_location, created_at').eq('id', userId).maybeSingle(),
    supabase.rpc('public_profile_totals', { p_user_id: userId }),
    supabase
      .from('items')
      .select('id, name, image_url, image_urls', { count: 'exact' })
      .eq('user_id', userId)
      .eq('is_hidden', false)
      .eq('status', 'published')
      .eq('is_available', true)
      .is('removed_at', null)
      .order('created_at', { ascending: false })
      .limit(3),
  ]);
  const t = Array.isArray(totals.data) ? totals.data[0] : totals.data;
  return {
    bio: profile.data?.bio ?? null,
    location: profile.data?.show_location ? profile.data?.location ?? null : null,
    year: profile.data?.created_at ? new Date(profile.data.created_at).getFullYear() : null,
    trades: Number(t?.trades_completed ?? 0),
    followers: Number(t?.follower_count ?? 0),
    following: Number(t?.following_count ?? 0),
    itemCount: items.count ?? items.data?.length ?? 0,
    items: (items.data ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      image: (Array.isArray(item.image_urls) && item.image_urls[0]) || item.image_url || null,
    })),
  };
}

/** Wraps a profile's photo, name and rating; hovering shows a small preview of that profile. */
const ProfileHoverCard: React.FC<ProfileHoverCardProps> = ({ userId, name, avatarUrl, rating, reviewCount, children }) => {
  const [opened, setOpened] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ['profile-preview', userId],
    queryFn: () => loadPreview(userId as string),
    enabled: opened && !!userId,
    staleTime: 60_000,
  });

  if (!userId) return <>{children}</>;
  const profileLink = `/other-person-profile?userId=${userId}`;
  const counts: [number, string][] = data
    ? [
        [data.trades, plural(data.trades, 'trade')],
        [data.itemCount, plural(data.itemCount, 'item')],
        [data.followers, plural(data.followers, 'follower')],
        [data.following, 'following'],
      ]
    : [];

  return (
    <HoverCard openDelay={250} closeDelay={150} onOpenChange={(open) => open && setOpened(true)}>
      <HoverCardTrigger asChild>
        <div className="flex items-center gap-3">{children}</div>
      </HoverCardTrigger>
      <HoverCardContent align="start" className="w-80 rounded-xl p-4" data-testid="profile-preview">
        <div className="flex items-start gap-3">
          <Avatar className="h-12 w-12 shrink-0 !ring-0 !shadow-none bg-transparent profile-icon-border">
            <AvatarImage src={avatarUrl || undefined} className="object-cover" />
            <AvatarFallback className="bg-primary text-primary-foreground font-bold">{name.substring(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate font-semibold text-foreground">{name}</span>
              <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                <Star size={14} fill="#FFD700" color="#FFD700" />
                {rating.toFixed(1)} ({reviewCount})
              </span>
            </div>
            {data && (data.location || data.year) && (
              <div className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                {data.location && (
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{data.location}</span>
                )}
                {data.year && (
                  <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{data.year}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {isLoading || !data ? (
          <div className="mt-4 space-y-2" aria-hidden="true">
            <div className="h-3 w-3/4 rounded bg-muted" />
            <div className="h-3 w-1/2 rounded bg-muted" />
          </div>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {counts.map(([n, label]) => (
                <span key={label}><span className="font-semibold text-foreground">{n}</span> {label}</span>
              ))}
            </div>
            {data.bio && <p className="mt-3 line-clamp-3 text-sm text-foreground">{data.bio}</p>}
            {data.items.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {data.items.map((item) => (
                  <div key={item.id} className="aspect-square overflow-hidden rounded-lg bg-muted" title={item.name}>
                    {item.image && <img src={item.image} alt={item.name} className="h-full w-full object-cover" />}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <Link to={profileLink} className="mt-4 block text-sm font-medium text-primary hover:underline">
          View profile
        </Link>
      </HoverCardContent>
    </HoverCard>
  );
};

export default ProfileHoverCard;
