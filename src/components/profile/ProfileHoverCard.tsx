import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Calendar, MapPin, Star } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Link } from '@/lib/router-compat';
import { isProfileId } from '@/lib/profile-url';
import { fetchUserReviews } from '@/services/authService';

interface ProfileHoverCardProps {
  userId?: string | null | undefined;
  /** How the wrapped photo and name are laid out; a row by default. */
  className?: string;
  align?: 'start' | 'center' | 'end';
  /** Show the person's rating in the preview; for places that don't already show it beside the name. */
  showRating?: boolean;
  children: React.ReactNode;
}

const TEST_PERSON_YEAR = 2025;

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
    // The few leftover test people have no account and so no join date; they get a made-up year at the owner's request.
    year: profile.data?.created_at ? new Date(profile.data.created_at).getFullYear() : TEST_PERSON_YEAR,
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
const ProfileHoverCard: React.FC<ProfileHoverCardProps> = ({ userId, className = 'flex items-center gap-3', align = 'start', showRating = false, children }) => {
  const [opened, setOpened] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ['profile-preview', userId],
    queryFn: () => loadPreview(userId as string),
    enabled: opened && !!userId,
    staleTime: 60_000,
  });

  const { data: reviews } = useQuery({
    queryKey: ['partner-reviews', userId],
    queryFn: () => fetchUserReviews(userId as string),
    enabled: showRating && opened && !!userId && isProfileId(userId),
    staleTime: 60_000,
  });
  const reviewCount = reviews?.length ?? 0;
  const rating = reviewCount
    ? (reviews as { rating?: number | null }[]).reduce((sum, review) => sum + (review.rating ?? 0), 0) / reviewCount
    : 0;

  // Sample people have made-up IDs and no profile to preview.
  if (!userId || !isProfileId(userId)) return <div className={className}>{children}</div>;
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
        <div className={className}>{children}</div>
      </HoverCardTrigger>
      <HoverCardContent align={align} className="relative flex w-80 flex-col gap-3 rounded-xl p-4" data-testid="profile-preview">
        {/* The way to the full profile is a diagonal arrow in the corner, not a text link. */}
        <Link
          to={profileLink}
          aria-label="View profile"
          title="View profile"
          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowUpRight className="h-4 w-4" />
        </Link>
        {/* The photo, name and rating already sit right above in the header, so the card starts with what's new.
            Every section is spaced by the gap alone, so a card with no location or year has no empty band on top. */}
        {data && (data.location || data.year || showRating) && (
          <div className="flex flex-wrap items-center gap-x-3 pr-8 text-sm text-muted-foreground">
            {showRating && reviews && (
              <span className="flex items-center gap-1" data-testid="profile-preview-rating">
                <Star size={14} fill="#FFD700" color="#FFD700" />
                {rating.toFixed(1)} ({reviewCount})
              </span>
            )}
            {data.location && (
              <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{data.location}</span>
            )}
            {data.year && (
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{data.year}</span>
            )}
          </div>
        )}

        {isLoading || !data ? (
          <div className="space-y-2" aria-hidden="true">
            <div className="h-3 w-3/4 rounded bg-muted" />
            <div className="h-3 w-1/2 rounded bg-muted" />
          </div>
        ) : (
          <>
            {/* Four fixed columns, so the counts sit on one row whatever the numbers are. */}
            <div className="grid grid-cols-4 gap-2 text-sm" data-testid="profile-preview-counts">
              {counts.map(([n, label]) => (
                <div key={label} className="min-w-0">
                  <div className="truncate font-semibold text-foreground">{n}</div>
                  <div className="truncate text-xs text-muted-foreground">{label}</div>
                </div>
              ))}
            </div>
            {data.bio && <p className="line-clamp-3 text-sm text-foreground">{data.bio}</p>}
            {data.items.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {data.items.map((item) => (
                  <div key={item.id} className="aspect-square overflow-hidden rounded-lg bg-muted" title={item.name}>
                    {item.image && <img src={item.image} alt={item.name} className="h-full w-full object-cover" />}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

      </HoverCardContent>
    </HoverCard>
  );
};

export default ProfileHoverCard;
