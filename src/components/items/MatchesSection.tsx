import { refreshItemLikeCounts } from '@/lib/itemLikeCounts';
import ItemLikeIcon from '@/components/items/ItemLikeIcon';
import React, { useState, useEffect } from 'react';
import { Heart, Check, MessageCircle } from 'lucide-react';
import { Link, useNavigate } from '@/lib/router-compat';
import ExploreItemModal from '@/components/items/ExploreItemModal';
import { Item } from '@/types/item';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { useItemsInActiveTrades } from '@/hooks/useItemsInActiveTrades';

interface MatchItem {
  id: string;
  name: string;
  image: string;
  image_url?: string | undefined;
  image_urls?: string[] | undefined;
  user_id: string;
  priceRangeMin?: number | undefined;
  priceRangeMax?: number | undefined;
  price_range_min?: number | undefined;
  price_range_max?: number | undefined;
  condition?: string | undefined;
  category?: string | undefined;
  description?: string | undefined;
  myItemId?: string | undefined;
  myItemName?: string | undefined;
  myItemImage?: string | undefined;
  tradeChatId?: string | undefined;
}

interface UserMatchItem {
  id: string;
  name: string;
  image_url?: string | null;
  image_urls?: string[] | null;
}

const HoverItemImage = ({ primary, images, name }: { primary?: string | undefined; images?: string[] | undefined; name: string }) => {
  const allImages = Array.from(new Set([primary, ...(images || [])].filter(Boolean) as string[]));
  const [imageIndex, setImageIndex] = useState(0);

  if (allImages.length === 0) {
    return (
      <div className="flex-1 relative overflow-hidden bg-muted" />
    );
  }

  return (
    <div
      className="flex-1 relative overflow-hidden"
      onMouseEnter={() => {
        if (allImages.length > 1) setImageIndex(1);
      }}
      onMouseLeave={() => setImageIndex(0)}
    >
      <img
        src={allImages[imageIndex] || allImages[0]}
        alt={name}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

// Sample/demo matches for when no real data exists
const SAMPLE_MATCHES: MatchItem[] = [
  {
    id: 'sample-1',
    name: 'Vintage Leather Jacket',
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400&h=400&fit=crop',
    user_id: 'sample-user-1',
    priceRangeMin: 80,
    priceRangeMax: 120,
    condition: 'Good',
    category: 'Clothing',
    description: 'Classic vintage leather jacket in excellent condition',
    myItemId: 'my-sample-1',
    myItemName: 'Denim Jacket',
    myItemImage: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-2',
    name: 'Retro Polaroid Camera',
    image: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=400&h=400&fit=crop',
    user_id: 'sample-user-2',
    priceRangeMin: 50,
    priceRangeMax: 80,
    condition: 'Like New',
    category: 'Electronics',
    description: 'Working vintage Polaroid camera with case',
    myItemId: 'my-sample-2',
    myItemName: 'Digital Camera',
    myItemImage: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-3',
    name: 'Handmade Ceramic Vase',
    image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=400&h=400&fit=crop',
    user_id: 'sample-user-3',
    priceRangeMin: 30,
    priceRangeMax: 50,
    condition: 'New',
    category: 'Home & Garden',
    description: 'Beautiful handcrafted ceramic vase',
    myItemId: 'my-sample-3',
    myItemName: 'Plant Pot',
    myItemImage: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-4',
    name: 'Acoustic Guitar',
    image: 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?w=400&h=400&fit=crop',
    user_id: 'sample-user-4',
    priceRangeMin: 150,
    priceRangeMax: 250,
    condition: 'Good',
    category: 'Musical Instruments',
    description: 'Well-maintained acoustic guitar with soft case',
    myItemId: 'my-sample-4',
    myItemName: 'Electric Keyboard',
    myItemImage: 'https://images.unsplash.com/photo-1520523839897-bd0b52f945a0?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-5',
    name: 'Vintage Record Player',
    image: 'https://images.unsplash.com/photo-1539375665275-f9de415ef9ac?w=400&h=400&fit=crop',
    user_id: 'sample-user-5',
    priceRangeMin: 100,
    priceRangeMax: 180,
    condition: 'Good',
    category: 'Electronics',
    description: 'Classic vinyl record player in working condition',
    myItemId: 'my-sample-5',
    myItemName: 'Bluetooth Speaker',
    myItemImage: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-6',
    name: 'Antique Desk Lamp',
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&h=400&fit=crop',
    user_id: 'sample-user-6',
    priceRangeMin: 40,
    priceRangeMax: 70,
    condition: 'Good',
    category: 'Home & Garden',
    description: 'Beautiful brass desk lamp from the 1960s',
    myItemId: 'my-sample-6',
    myItemName: 'LED Floor Lamp',
    myItemImage: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-7',
    name: 'Mountain Bike',
    image: 'https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?w=400&h=400&fit=crop',
    user_id: 'sample-user-7',
    priceRangeMin: 200,
    priceRangeMax: 350,
    condition: 'Good',
    category: 'Sports & Outdoors',
    description: '21-speed mountain bike, recently tuned',
    myItemId: 'my-sample-7',
    myItemName: 'Road Bike',
    myItemImage: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-8',
    name: 'Vintage Typewriter',
    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=400&fit=crop',
    user_id: 'sample-user-8',
    priceRangeMin: 60,
    priceRangeMax: 100,
    condition: 'Good',
    category: 'Collectibles',
    description: 'Working Olivetti typewriter from the 1970s',
    myItemId: 'my-sample-8',
    myItemName: 'Mechanical Keyboard',
    myItemImage: 'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-9',
    name: 'Designer Sunglasses',
    image: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=400&h=400&fit=crop',
    user_id: 'sample-user-9',
    priceRangeMin: 70,
    priceRangeMax: 120,
    condition: 'Like New',
    category: 'Accessories',
    description: 'Ray-Ban Wayfarer sunglasses with case',
    myItemId: 'my-sample-9',
    myItemName: 'Aviator Sunglasses',
    myItemImage: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-10',
    name: 'Camping Tent',
    image: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=400&h=400&fit=crop',
    user_id: 'sample-user-10',
    priceRangeMin: 80,
    priceRangeMax: 150,
    condition: 'Good',
    category: 'Sports & Outdoors',
    description: '4-person dome tent, waterproof',
    myItemId: 'my-sample-10',
    myItemName: 'Hiking Backpack',
    myItemImage: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-11',
    name: 'Vintage Watch',
    image: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=400&h=400&fit=crop',
    user_id: 'sample-user-11',
    priceRangeMin: 120,
    priceRangeMax: 200,
    condition: 'Good',
    category: 'Accessories',
    description: 'Classic mechanical watch, keeps perfect time',
    myItemId: 'my-sample-11',
    myItemName: 'Smart Watch',
    myItemImage: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=100&h=100&fit=crop',
  },
  {
    id: 'sample-12',
    name: 'Art Deco Mirror',
    image: 'https://images.unsplash.com/photo-1618220179428-22790b461013?w=400&h=400&fit=crop',
    user_id: 'sample-user-12',
    priceRangeMin: 50,
    priceRangeMax: 90,
    condition: 'Good',
    category: 'Home & Garden',
    description: 'Stunning art deco wall mirror with gold frame',
    myItemId: 'my-sample-12',
    myItemName: 'Modern Mirror',
    myItemImage: 'https://images.unsplash.com/photo-1622556498246-755f44ca76f3?w=100&h=100&fit=crop',
  },
];

const MatchesSection = () => {
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number>(0);
  const [selectedMatchedItemImage, setSelectedMatchedItemImage] = useState<string>('');
  const [selectedMatchedItemId, setSelectedMatchedItemId] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [likedItemIds, setLikedItemIds] = useState<Set<string>>(new Set());
  const [isCreatingTrade, setIsCreatingTrade] = useState<string | null>(null);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userItems, setUserItems] = useState<UserMatchItem[]>([]);
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { tradeChatByItem } = useItemsInActiveTrades();

  // Fetch real items from the database
  useEffect(() => {
    // Wait until auth has resolved so we don't flash items fetched without user context
    if (authLoading) return;
    const fetchMatches = async () => {
      setLoading(true);
      
      try {
        // First, get the current user's items
        let myItems: UserMatchItem[] = [];
        if (user) {
          const { data: userItemsData } = await supabase
            .from('items')
            .select('id, name, image_url, image_urls')
            .eq('user_id', user.id)
            .eq('status', 'published')
            .eq('is_available', true)
            .limit(5);
          
          myItems = userItemsData || [];
          setUserItems(myItems);
        }

        // Fetch other users' items (potential matches)
        const query = supabase
          .from('items')
          .select('*')
          .eq('status', 'published')
          .eq('is_available', true)
          .order('created_at', { ascending: false })
          .limit(10);
        
        // Exclude current user's items if logged in
        if (user) {
          query.neq('user_id', user.id);
        }

        const { data: itemsData, error } = await query;

        if (error) {
          console.error('Error fetching matches:', error);
          setLoading(false);
          return;
        }

        // Transform items to match format and pair with user's items
        // Items already in a trade with the viewer stay, and link to that chat
        const transformedMatches: MatchItem[] = (itemsData || [])
          .map((item, index) => {
          const myItem = myItems[index % Math.max(myItems.length, 1)] || null;
          const imageUrl = item.image_url || (item.image_urls && item.image_urls[0]) || '';
          const myItemImageUrl = myItem ? (myItem.image_url || (myItem.image_urls && myItem.image_urls[0]) || '') : '';
          
          return {
            id: item.id,
            name: item.name,
            image: imageUrl,
            image_url: imageUrl,
            image_urls: item.image_urls || [],
            user_id: item.user_id,
            priceRangeMin: item.price_range_min ?? undefined,
            priceRangeMax: item.price_range_max ?? undefined,
            price_range_min: item.price_range_min ?? undefined,
            price_range_max: item.price_range_max ?? undefined,
            condition: item.condition ?? undefined,
            category: item.category ?? undefined,
            description: item.description ?? undefined,
            myItemId: myItem?.id,
            myItemName: myItem?.name,
            myItemImage: myItemImageUrl,
            tradeChatId: tradeChatByItem.get(item.id),
          };
        });

        // If no real matches found, use sample data
        if (transformedMatches.length === 0) {
          setMatches(SAMPLE_MATCHES);
        } else {
          setMatches(transformedMatches);
        }
      } catch (err) {
        console.error('Error in fetchMatches:', err);
        // Fallback to sample matches on error
        setMatches(SAMPLE_MATCHES);
      } finally {
        setLoading(false);
      }
    };

    fetchMatches();
  }, [user, authLoading, tradeChatByItem]);

  // Fetch liked items on mount
  useEffect(() => {
    const fetchLikedItems = async () => {
      if (!user) {
        setLikedItemIds(new Set());
        return;
      }

      const { data, error } = await supabase
        .from('liked_items')
        .select('item_id')
        .eq('user_id', user.id);

      if (!error && data) {
        setLikedItemIds(new Set(data.map(l => l.item_id)));
      }
    };

    fetchLikedItems();
  }, [user]);

  // Restore modal state from sessionStorage (for back navigation from item page)
  useEffect(() => {
    if (matches.length === 0) return;
    
    const savedModalState = sessionStorage.getItem('returnToModal');
    if (savedModalState) {
      try {
        const { itemId, returnUrl } = JSON.parse(savedModalState);
        
        // Only restore if we're on the same page we left from
        if (returnUrl === '/' || returnUrl.startsWith('/test2')) {
          const matchIndex = matches.findIndex(m => m.id === itemId);
          if (matchIndex >= 0) {
            const match = matches[matchIndex];
            if (!match) return;
            setSelectedItem({
              id: match.id,
              name: match.name,
              image: match.image,
              category: match.category,
              condition: match.condition,
              description: match.description,
              priceRangeMin: match.priceRangeMin,
              priceRangeMax: match.priceRangeMax,
              user_id: match.user_id
            });
            setSelectedItemIndex(matchIndex);
            setSelectedMatchedItemImage(match.myItemImage || '');
            setSelectedMatchedItemId(match.myItemId || '');
            setIsModalOpen(true);
            // Only clear after successfully restoring
            sessionStorage.removeItem('returnToModal');
          }
        }
      } catch (e) {
        console.error('Error restoring modal state:', e);
        sessionStorage.removeItem('returnToModal');
      }
    }
  }, [matches]);

  const handleLikeItem = async (itemId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      navigate('/auth');
      return;
    }

    // Check if this is a sample item (not a real database item)
    const isSampleItem = itemId.startsWith('sample-');
    
    if (isSampleItem) {
      // For sample items, just toggle the UI state locally without database operations
      const isLiked = likedItemIds.has(itemId);
      if (isLiked) {
        setLikedItemIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(itemId);
          return newSet;
        });
      } else {
        setLikedItemIds(prev => new Set(prev).add(itemId));
      }
      return;
    }

    const isLiked = likedItemIds.has(itemId);

    if (isLiked) {
      const { error } = await supabase
        .from('liked_items')
        .delete()
        .eq('user_id', user.id)
        .eq('item_id', itemId);
      refreshItemLikeCounts();

      if (!error) {
        setLikedItemIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(itemId);
          return newSet;
        });
      }
    } else {
      const { error } = await supabase
        .from('liked_items')
        .insert({ user_id: user.id, item_id: itemId });
      refreshItemLikeCounts();

      if (!error) {
        setLikedItemIds(prev => new Set(prev).add(itemId));
      }
    }
  };

  const handleRequestTrade = async (item: MatchItem, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!user) {
      navigate('/auth');
      return;
    }

    // Check if this is a sample item
    const isSampleItem = item.id.startsWith('sample-');
    
    if (isSampleItem) {
      toast.info('This is a demo item. Post your own items to start real trades!');
      return;
    }

    if (!item.myItemId) {
      toast.error('You need to post an item first to trade');
      navigate('/post-item');
      return;
    }

    setIsCreatingTrade(item.id);

    try {
      // Check if a conversation already exists
      const { data: existing } = await supabase
        .from('trade_conversations')
        .select('id')
        .eq('requester_id', user.id)
        .eq('owner_id', item.user_id)
        .eq('owner_item_id', item.id)
        .maybeSingle();

      if (existing) {
        // Navigate to existing conversation
        navigate(`/messages?conversation=${existing.id}`);
        return;
      }

      // Create new trade conversation
      const { data: conversation, error } = await supabase
        .from('trade_conversations')
        .insert({
          requester_id: user.id,
          owner_id: item.user_id,
          requester_item_id: item.myItemId,
          requester_item_ids: [item.myItemId],
          owner_item_id: item.id,
          status: 'pending'
        })
        .select('*')
        .single();

      if (error) {
        console.error('Error creating trade:', error);
        toast.error('Failed to start trade chat');
        return;
      }

      // Send initial trade message
      const message = `Hi! I'd like to trade my ${item.myItemName} for your ${item.name}. Let me know if you're interested!`;

      await supabase
        .from('trade_messages')
        .insert({
          conversation_id: conversation.id,
          sender_id: user.id,
          message: message
        });

      // Navigate to messages with the new conversation using state for proper handling
      navigate('/messages', { 
        state: { 
          tradeConversationId: conversation.id, 
          newTrade: true 
        } 
      });
    } catch (error) {
      console.error('Error requesting trade:', error);
      toast.error('Failed to start trade chat');
    } finally {
      setIsCreatingTrade(null);
    }
  };

  const handleCardClick = (item: MatchItem, index: number) => {
    setSelectedItem({
      id: item.id,
      name: item.name,
      image: item.image,
      image_url: item.image_url,
      image_urls: item.image_urls,
      category: item.category,
      condition: item.condition,
      description: item.description,
      priceRangeMin: item.priceRangeMin,
      priceRangeMax: item.priceRangeMax,
      user_id: item.user_id,
    });
    setSelectedItemIndex(index);
    setSelectedMatchedItemImage(item.myItemImage || '');
    setSelectedMatchedItemId(item.myItemId || '');
    setIsModalOpen(true);
  };

  const handleNavigatePrev = () => {
    if (selectedItemIndex > 0) {
      const prevItem = matches[selectedItemIndex - 1];
      if (prevItem) handleCardClick(prevItem, selectedItemIndex - 1);
    }
  };

  const handleNavigateNext = () => {
    if (selectedItemIndex < matches.length - 1) {
      const nextItem = matches[selectedItemIndex + 1];
      if (nextItem) handleCardClick(nextItem, selectedItemIndex + 1);
    }
  };

  // Signed-out visitors have no items to match, so the section is not shown
  if (!authLoading && !user) return null;

  // Loading skeleton
  if (loading) {
    return (
      <div className="w-full">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-foreground">Your Matches</h2>
          <Link to="/matches" className="text-sm text-trademate-blue hover:underline">View all</Link>
        </div>
        <div className="overflow-x-auto overflow-y-hidden pb-2">
          <div className="flex gap-3 min-w-max">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex-shrink-0 w-48 sm:w-56 md:w-64 h-72 sm:h-80">
                <Skeleton className="w-full h-full rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // No matches
  if (matches.length === 0) {
    return (
      <div className="w-full">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-foreground">Your Matches</h2>
          <Link to="/matches" className="text-sm text-trademate-blue hover:underline">View all</Link>
        </div>
        <div className="text-center py-8 text-muted-foreground">
          <p>No matches found yet. Post an item to start matching!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">Your Matches</h2>
        <Link to="/matches" className="text-sm text-trademate-blue hover:underline">View all</Link>
      </div>
      
      <div className="overflow-x-auto overflow-y-hidden pb-2">
        <div className="flex gap-3 min-w-max">
          {matches.map((item, index) => (
            <div
              key={item.id}
              className="flex-shrink-0 w-48 sm:w-56 md:w-64 h-72 sm:h-80 relative bg-card rounded-xl overflow-hidden shadow-md cursor-pointer group flex flex-col touch-manipulation"
              onClick={() => handleCardClick(item, index)}
              onTouchEnd={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest('button') || target.closest('a') || target.closest('[role="button"]')) return;
                e.preventDefault();
                handleCardClick(item, index);
              }}
            >
              {/* Matched item thumbnail */}
              {item.myItemImage && (
                <div className="pointer-events-none absolute bottom-[5.75rem] right-3 z-10" data-testid="match-circle">
                  <div className="w-12 h-12 rounded-full border-2 border-background shadow-lg overflow-hidden bg-background">
                    <img 
                      src={item.myItemImage} 
                      alt="Your matched item" 
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              {/* Image */}
              <HoverItemImage primary={item.image} images={item.image_urls} name={item.name} />

              {/* Content */}
              <div className="p-3 h-20 flex flex-col justify-center">
                <h3 className="font-semibold text-sm truncate">{item.name}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-muted-foreground">
                    ${item.priceRangeMin || item.price_range_min || 0} - ${item.priceRangeMax || item.price_range_max || 0}
                  </span>
                  {item.condition && (
                    <span className="text-xs px-2 py-0.5 bg-muted rounded-full">
                      {item.condition}
                    </span>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="absolute top-3 right-3 flex gap-2">
                {/* Already in a trade with you: an always-visible chat button replaces the trade action */}
                {item.tradeChatId && (
                  <Link
                    to={`/messages?conversation=${item.tradeChatId}`}
                    data-testid="in-trade-chat"
                    onClick={(e) => e.stopPropagation()}
                    className="w-8 h-8 bg-primary text-primary-foreground rounded-full shadow-md flex items-center justify-center hover:opacity-90"
                    aria-label="In a trade with you. Go to chat"
                    title="In a trade with you — go to chat"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </Link>
                )}
                {/* Trade button - hover only */}
                <div className={`opacity-0 group-hover:opacity-100 transition-opacity ${item.tradeChatId ? 'hidden' : ''}`}>
                  <button
                    onClick={(e) => handleRequestTrade(item, e)}
                    disabled={isCreatingTrade === item.id}
                    className="w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center hover:bg-gray-50"
                    aria-label="Suggest trade"
                  >
                    <Check className={`w-4 h-4 text-trademate-blue ${isCreatingTrade === item.id ? 'animate-spin' : ''}`} />
                  </button>
                </div>
                {/* Heart button - always visible when liked, hover otherwise */}
                <button
                  onClick={(e) => handleLikeItem(item.id, e)}
                  className={`min-w-12 px-2 gap-1.5 w-auto h-8 bg-white rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 transition-opacity ${
                    likedItemIds.has(item.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                  aria-label={likedItemIds.has(item.id) ? "Unlike" : "Like"}
                >
                  <ItemLikeIcon itemId={item.id} liked={likedItemIds.has(item.id)}
                    className="w-4 h-4 text-red-500" 
                    fill={likedItemIds.has(item.id) ? "red" : "none"}
                  />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ExploreItemModal
        open={isModalOpen}
        item={selectedItem}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedItem(null);
        }}
        matchedItemImage={selectedMatchedItemImage}
        matchedItemId={selectedMatchedItemId}
        onNavigatePrev={handleNavigatePrev}
        onNavigateNext={handleNavigateNext}
        currentIndex={selectedItemIndex}
        totalItems={matches.length}
      />
    </div>
  );
};

export default MatchesSection;
