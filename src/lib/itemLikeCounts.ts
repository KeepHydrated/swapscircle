import { supabase } from '@/integrations/supabase/client';

export const ITEM_LIKES_CHANGED = 'item-likes-changed';
export const isLiveItemId = (id?: string) => !!id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

// Coalesce card requests into one aggregate-only call; never download liker identities.
let pending = new Map<string, { resolve: (count: number) => void; reject: (error: unknown) => void }[]>();
export const fetchItemLikeCount = (id: string): Promise<number> => new Promise((resolve, reject) => {
  const scheduled = pending.size > 0;
  pending.set(id, [...(pending.get(id) || []), { resolve, reject }]);
  if (!scheduled) queueMicrotask(async () => {
    const requests = pending;
    pending = new Map();
    try {
      const { data, error } = await supabase.rpc('get_item_like_counts', { item_ids: [...requests.keys()] });
      if (error) throw error;
      const counts = new Map((data || []).map(row => [row.item_id, Number(row.like_count)]));
      requests.forEach((listeners, itemId) => listeners.forEach(listener => listener.resolve(counts.get(itemId) || 0)));
    } catch (error) {
      requests.forEach(listeners => listeners.forEach(listener => listener.reject(error)));
    }
  });
});

export const refreshItemLikeCounts = () => window.dispatchEvent(new Event(ITEM_LIKES_CHANGED));
