import { useEffect } from 'react';
import { Heart } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { fetchItemLikeCount, isLiveItemId, ITEM_LIKES_CHANGED } from '@/lib/itemLikeCounts';

interface ItemLikeIconProps {
  itemId?: string | undefined;
  liked?: boolean | undefined;
  className?: string;
  fill?: string;
}

/** Heart and total share a single control; the count is never hidden when zero. */
export default function ItemLikeIcon({ itemId, liked, className, fill }: ItemLikeIconProps) {
  const live = isLiveItemId(itemId);
  const { data, isError, refetch } = useQuery({
    queryKey: ['item-like-count', itemId],
    queryFn: () => fetchItemLikeCount(itemId!),
    enabled: live,
    staleTime: 30_000,
  });
  useEffect(() => {
    if (!live) return;
    const refresh = () => { void refetch(); };
    window.addEventListener(ITEM_LIKES_CHANGED, refresh);
    return () => window.removeEventListener(ITEM_LIKES_CHANGED, refresh);
  }, [live, refetch]);
  const count = live ? (isError ? '—' : data ?? '…') : Number(!!liked);
  return <>
    <Heart className={`${className || 'h-4 w-4 text-red-500'} shrink-0`} fill={fill ?? (liked ? 'red' : 'none')} aria-hidden="true" />
    <span className="text-xs font-medium tabular-nums leading-none" aria-label={`${count} likes`}>{count}</span>
  </>;
}
