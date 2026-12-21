import { refreshItemLikeCounts } from '@/lib/itemLikeCounts';
import ItemLikeIcon from '@/components/items/ItemLikeIcon';
import React, { useState, useEffect } from 'react';
import { Heart, Check } from 'lucide-react';
import MainLayout from '@/components/layout/MainLayout';
import ExploreItemModal from '@/components/items/ExploreItemModal';
import { Item } from '@/types/item';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from '@/lib/router-compat';
import { supabase } from '@/integrations/supabase/client';
import { useItemsInActiveTrades } from '@/hooks/useItemsInActiveTrades';

interface MatchItem {
  id: string;
  name: string;
  image: string;
  image_urls: string[];
  priceRangeMin: number;
  priceRangeMax: number;
  condition: string;
  myItemImage: string;
  myItemId: string | undefined;
  category: string;
  description: string;
  user_id: string;
}

const Test: React.FC = () => {
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [likedItems, setLikedItems] = useState<Set<string>>(new Set());
  const [likedItemsLoading, setLikedItemsLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { itemsInActiveTrades } = useItemsInActiveTrades();

  // Fetch real items from database
  useEffect(() => {
    const fetchMatches = async () => {
      setLoading(true);
      try {
        const { data: session } = await supabase.auth.getSession();
        const currentUserId = session?.session?.user?.id;

        if (!currentUserId) {
          setMatches([]);
          setLoading(false);
          return;
        }

        // Fetch rejected item IDs first
        const { data: rejections } = await supabase
          .from('rejections')
          .select('item_id')
          .eq('user_id', currentUserId);
        
        const rejectedItemIds = new Set(rejections?.map(r => r.item_id) || []);

        // Fetch items that are NOT owned by the current user (to simulate matches)
        const { data: otherItems, error: otherError } = await supabase
          .from('items')
          .select('*')
          .eq('is_available', true)
          .eq('is_hidden', false)
          .neq('user_id', currentUserId)
          .not('image_url', 'is', null)
          .limit(30); // Fetch more to account for filtering

        if (otherError) {
          console.error('Error fetching items:', otherError);
          return;
        }

        // Filter out rejected items and items in active trades
        const filteredItems = (otherItems || []).filter(item => 
          !rejectedItemIds.has(item.id) && !itemsInActiveTrades.has(item.id)
        );

        // Fetch current user's items (to use as "my item" in matches)
        const { data: userItems, error: userError } = await supabase
          .from('items')
          .select('*')
          .eq('user_id', currentUserId)
          .eq('is_available', true)
          .limit(5);

        const myItems = (!userError && userItems) ? userItems : [];

        // Only show matches if user has items to trade
        if (myItems.length === 0) {
          setMatches([]);
          return;
        }

        // Create match pairs - cycle through user's items
        const matchData: MatchItem[] = filteredItems.slice(0, 10).map((item, index) => {
          const myItem = myItems[index % myItems.length];
          return {
            id: item.id,
            name: item.name,
            image: item.image_url || '/placeholder.svg',
            image_urls: item.image_urls || [item.image_url].filter(Boolean),
            priceRangeMin: item.price_range_min || 0,
            priceRangeMax: item.price_range_max || 0,
            condition: item.condition || 'Unknown',
            myItemImage: myItem?.image_url || myItem?.image_urls?.[0] || '',
            myItemId: myItem?.id,
            category: item.category || 'Other',
            description: item.description || '',
            user_id: item.user_id,
          };
        });

        setMatches(matchData);
      } catch (error) {
        console.error('Error:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchMatches();
  }, [itemsInActiveTrades]);

  // Fetch liked items from database on mount
  useEffect(() => {
    const fetchLikedItems = async () => {
      setLikedItemsLoading(true);
      if (!user) {
        setLikedItems(new Set());
        setLikedItemsLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('liked_items')
        .select('item_id')
        .eq('user_id', user.id);

      if (!error && data) {
        setLikedItems(new Set(data.map(l => l.item_id)));
      }
      setLikedItemsLoading(false);
    };

    fetchLikedItems();
  }, [user]);

  const displayedMatches = matches.filter(match => !likedItems.has(match.id));

  const convertToItem = (match: MatchItem): Item => ({
    id: match.id,
    name: match.name,
    image: match.image,
    image_urls: match.image_urls,
    priceRangeMin: match.priceRangeMin,
    priceRangeMax: match.priceRangeMax,
    condition: match.condition,
    category: match.category,
    description: match.description,
    user_id: match.user_id,
  });

  // Restore modal state from sessionStorage (for back navigation from item page)
  useEffect(() => {
    if (matches.length === 0) return;
    
    const savedModalState = sessionStorage.getItem('returnToModal');
    if (savedModalState) {
      try {
        const { itemId, returnUrl } = JSON.parse(savedModalState);
        
        // Only restore if we're on the matches page
        if (returnUrl === '/matches' || returnUrl.startsWith('/matches')) {
          const matchIndex = matches.findIndex(m => m.id === itemId);
          if (matchIndex >= 0) {
            const match = matches[matchIndex];
            if (match) setSelectedItem(convertToItem(match));
            setSelectedIndex(matchIndex);
            setIsModalOpen(true);
            // Only clear after successfully restoring
            sessionStorage.removeItem('returnToModal');
          } else {
            // Item not found, clear storage
            sessionStorage.removeItem('returnToModal');
          }
        }
      } catch (e) {
        console.error('Error restoring modal state:', e);
        sessionStorage.removeItem('returnToModal');
      }
    }
  }, [matches]);

  const handleLike = async (id: string, myItemId?: string) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    
    const isCurrentlyLiked = likedItems.has(id);
    console.log('[Matches] handleLike called:', { id, myItemId, isCurrentlyLiked, userId: user.id });
    
    // Optimistic update
    setLikedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });

    // Persist to database
    if (isCurrentlyLiked) {
      const { error } = await supabase
        .from('liked_items')
        .delete()
        .eq('user_id', user.id)
        .eq('item_id', id);
      refreshItemLikeCounts();
      
      console.log('[Matches] Unlike result:', { error });
      if (error) {
        console.error('Error removing like:', error);
        // Revert on error
        setLikedItems((prev) => new Set([...prev, id]));
      }
    } else {
      const { data, error } = await supabase
        .from('liked_items')
        .insert({ user_id: user.id, item_id: id, my_item_id: myItemId || null })
        .select();
      refreshItemLikeCounts();
      
      console.log('[Matches] Like result:', { data, error });
      if (error) {
        console.error('Error saving like:', error);
        // Revert on error
        setLikedItems((prev) => {
          const newSet = new Set(prev);
          newSet.delete(id);
          return newSet;
        });
      }
    }
  };

  const handleRequestTrade = async (match: MatchItem) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    
    // Need a valid myItemId to create a trade
    if (!match.myItemId) {
      console.error('No user item available for trade');
      return;
    }

    try {
      // Create trade conversation
      const { data: conversation, error } = await supabase
        .from('trade_conversations')
        .insert({
          requester_id: user.id,
          owner_id: match.user_id,
          requester_item_id: match.myItemId,
          requester_item_ids: [match.myItemId],
          owner_item_id: match.id,
          status: 'pending'
        })
        .select('id')
        .single();

      if (error) {
        // If duplicate, try to find existing conversation
        const { data: existing } = await supabase
          .from('trade_conversations')
          .select('id')
          .eq('requester_id', user.id)
          .eq('owner_id', match.user_id)
          .eq('owner_item_id', match.id)
          .single();
        
        if (existing) {
          navigate(`/messages?conversation=${existing.id}`);
          return;
        }
        console.error('Error creating trade:', error);
        return;
      }

      // Navigate to messages with the specific conversation
      navigate(`/messages?conversation=${conversation.id}`);
    } catch (err) {
      console.error('Error:', err);
    }
  };


  const handleCardClick = (match: MatchItem, index: number) => {
    setSelectedItem(convertToItem(match));
    setSelectedIndex(index);
    setIsModalOpen(true);
  };

  const handleNavigatePrev = () => {
    if (selectedIndex > 0) {
      const newIndex = selectedIndex - 1;
      setSelectedIndex(newIndex);
      const nextMatch = displayedMatches[newIndex];
      if (nextMatch) setSelectedItem(convertToItem(nextMatch));
    }
  };

  const handleNavigateNext = () => {
    if (selectedIndex < displayedMatches.length - 1) {
      const newIndex = selectedIndex + 1;
      setSelectedIndex(newIndex);
      const nextMatch = displayedMatches[newIndex];
      if (nextMatch) setSelectedItem(convertToItem(nextMatch));
    }
  };

  if (loading || likedItemsLoading) {
    return (
      <MainLayout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="pt-4" />
      
      
      {displayedMatches.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <p>No matches found. Try posting some items first!</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {displayedMatches.map((match, index) => (
            <div
              key={match.id}
              className="relative bg-card rounded-xl overflow-hidden shadow-md cursor-pointer group"
              onClick={() => handleCardClick(match, index)}
            >
              {/* Matched item thumbnail */}
              {match.myItemImage && (
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex aspect-square items-end justify-end p-3" data-testid="match-circle">
                  <div className="w-14 h-14 rounded-full border-2 border-background shadow-lg overflow-hidden bg-background">
                    <img 
                      src={match.myItemImage} 
                      alt="Your matched item" 
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              {/* Image */}
              <div className="aspect-square relative overflow-hidden">
                <img
                  src={match.image}
                  alt={match.name}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Content */}
              <div className="p-3">
                <h3 className="font-semibold text-sm truncate">{match.name}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-muted-foreground">
                    ${match.priceRangeMin} - ${match.priceRangeMax}
                  </span>
                  <span className="text-xs px-2 py-0.5 bg-muted rounded-full">
                    {match.condition}
                  </span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="absolute top-3 right-3 flex gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRequestTrade(match);
                  }}
                  className="w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label="Suggest trade"
                >
                  <Check className="w-4 h-4 text-trademate-blue" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLike(match.id, match.myItemId);
                  }}
                  className={`min-w-12 px-2 gap-1.5 w-auto h-8 bg-white rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 transition-opacity ${
                    likedItems.has(match.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                  aria-label={likedItems.has(match.id) ? "Unlike" : "Like"}
                >
                  <ItemLikeIcon itemId={match.id} liked={likedItems.has(match.id)}
                    className="w-4 h-4 text-red-500" 
                    fill={likedItems.has(match.id) ? "red" : "none"}
                  />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ExploreItemModal
        open={isModalOpen}
        item={selectedItem}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedItem(null);
        }}
        onNavigatePrev={handleNavigatePrev}
        onNavigateNext={handleNavigateNext}
        currentIndex={selectedIndex}
        totalItems={displayedMatches.length}
        matchedItemImage={displayedMatches[selectedIndex]?.myItemImage}
        matchedItemId={displayedMatches[selectedIndex]?.myItemId}
        liked={selectedItem ? likedItems.has(selectedItem.id) : false}
        onLike={() => {
          if (!selectedItem) return;
          setLikedItems(prev => new Set([...prev, selectedItem.id]));
          setIsModalOpen(false);
          setSelectedItem(null);
        }}
        onHideItem={(id) => {
          // Remove the hidden item from matches immediately
          setMatches(prev => prev.filter(m => m.id !== id));
          // Close modal and navigate to next item or close if none left
          const newMatches = matches.filter(m => m.id !== id);
          if (newMatches.length === 0) {
            setIsModalOpen(false);
            setSelectedItem(null);
          } else if (selectedIndex >= newMatches.length) {
            // If we were at the last item, go to the new last item
            const newIndex = newMatches.length - 1;
            setSelectedIndex(newIndex);
            const nextMatch = newMatches[newIndex];
            if (nextMatch) setSelectedItem(convertToItem(nextMatch));
          } else {
            // Stay at current index but update to new item at that position
            const nextMatch = newMatches[selectedIndex];
            if (nextMatch) setSelectedItem(convertToItem(nextMatch));
          }
        }}
      />
    </MainLayout>
  );
};

export default Test;
