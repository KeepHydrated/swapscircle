import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';

interface AdminItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  condition: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  price_range_min: number | null;
  price_range_max: number | null;
  status: string;
  created_at: string | null;
  user_id: string;
  owner?: { username: string | null; name: string | null } | null;
}

const photo = (item: AdminItem) => item.image_urls?.[0] || item.image_url || '';
const ownerName = (item: AdminItem) => item.owner?.username || item.owner?.name || 'Unknown user';
const price = (item: AdminItem) =>
  item.price_range_min != null || item.price_range_max != null
    ? `$${item.price_range_min ?? 0} - $${item.price_range_max ?? ''}` : 'Not specified';

const AdminItems: React.FC = () => {
  const [items, setItems] = useState<AdminItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewId, setPreviewId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('items')
        .select('id, name, description, category, condition, image_url, image_urls, price_range_min, price_range_max, status, created_at, user_id')
        .order('created_at', { ascending: false });
      if (error) console.error('Error fetching items:', error);
      const rows = (data || []) as AdminItem[];
      const ids = [...new Set(rows.map(r => r.user_id))];
      if (ids.length) {
        const { data: profiles } = await supabase.from('profiles').select('id, username, name').in('id', ids);
        const map = new Map((profiles || []).map(p => [p.id, p]));
        rows.forEach(r => { r.owner = map.get(r.user_id) || null; });
      }
      setItems(rows);
      setIsLoading(false);
    })();
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? items.filter(i => [i.name, i.category, i.owner?.username, i.owner?.name].some(v => v?.toLowerCase().includes(q)))
    : items;
  const preview = items.find(i => i.id === previewId);

  const goTo = (delta: number) => {
    if (!previewId || filtered.length < 2) return;
    const index = filtered.findIndex(i => i.id === previewId);
    const next = filtered[index === -1 ? 0 : (index + delta + filtered.length) % filtered.length];
    if (next) setPreviewId(next.id);
  };

  return (
    <>
      <div className="w-full px-6">
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by item, category, or owner..." value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" />
        </div>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {q ? 'No items found matching your search.' : 'No items added yet.'}
          </div>
        ) : (
          <div>
            {filtered.map(item => (
              <div key={item.id} onClick={() => setPreviewId(item.id)}
                className="flex items-center gap-3 border-b border-border bg-background py-4 last:border-b-0 cursor-pointer hover:bg-muted/50 transition-colors">
                <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 p-0 text-primary"
                  aria-label={`Open item preview: ${item.name}`}
                  onClick={(e) => { e.stopPropagation(); setPreviewId(item.id); }}>
                  <ChevronRight className="h-5 w-5" />
                </Button>
                <span className="w-24 shrink-0 text-sm text-muted-foreground sm:w-32">
                  {item.created_at ? format(new Date(item.created_at), 'MMM d, yyyy') : ''}
                </span>
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-muted">
                    {photo(item) && <img src={photo(item)} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium truncate">{item.name}</div>
                    <div className="text-sm text-muted-foreground truncate">{ownerName(item)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <Sheet open={!!previewId} onOpenChange={(open) => { if (!open) setPreviewId(null); }}>
        <SheetContent side="right" overlayClassName="z-[10000]"
          className="z-[10000] flex w-full flex-col overflow-hidden bg-background px-0 pb-0 pt-0 sm:max-w-[560px]"
          closeButton={
            <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Previous item"
                disabled={filtered.length < 2} onClick={() => goTo(-1)}><ChevronLeft className="h-5 w-5" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Next item"
                disabled={filtered.length < 2} onClick={() => goTo(1)}><ChevronRight className="h-5 w-5" /></Button>
            </div>
          }>
          <SheetTitle className="sr-only">Item details</SheetTitle>
          <SheetDescription className="sr-only">Details for the selected item.</SheetDescription>
          <div className="flex shrink-0 items-center px-5 py-4 pr-24 sm:px-8 sm:pr-24">
            <p className="text-sm text-muted-foreground">
              {preview?.created_at ? `Added ${format(new Date(preview.created_at), 'MMM d, yyyy h:mm a')}` : ''}
            </p>
          </div>
          {preview && (
            <div key={preview.id} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 sm:px-8">
              <div className="aspect-square w-full overflow-hidden rounded-lg bg-muted">
                {photo(preview) && <img src={photo(preview)} alt={preview.name} className="h-full w-full object-cover" />}
              </div>
              <h2 className="mt-4 text-xl font-semibold">{preview.name}</h2>
              <p className="text-sm text-muted-foreground">by {ownerName(preview)}</p>
              {preview.description && <p className="mt-4 text-sm leading-relaxed">{preview.description}</p>}
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
                <div><div className="text-muted-foreground">Category</div>{preview.category || '—'}</div>
                <div><div className="text-muted-foreground">Condition</div>{preview.condition || '—'}</div>
                <div><div className="text-muted-foreground">Price range</div>{price(preview)}</div>
                <div><div className="text-muted-foreground">Status</div><span className="capitalize">{preview.status}</span></div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
};

export default AdminItems;
