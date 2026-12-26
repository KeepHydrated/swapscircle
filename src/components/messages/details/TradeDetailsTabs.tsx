
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Check, X, Tag, Layers, Shield, DollarSign, ChevronLeft, ChevronRight, Star, Undo2, ArrowUpRight, Clock, Loader2, Bell } from 'lucide-react';
import { updateTradeAcceptance, takeBackTradeAcceptance, rejectTrade, fetchUserTradeConversations, updateTradeStatus, completeAcceptedTrade } from '@/services/tradeService';
import { checkReviewEligibility } from '@/services/reviewService';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Link } from '@/lib/router-compat';
import ReviewModal from '@/components/trade/ReviewModal';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { supabase } from '@/integrations/supabase/client';
import { ACCEPTANCE_TAKEN_BACK_MESSAGE, canTakeBackAcceptance } from '@/lib/api-schemas/trade';
import type { SampleTradeAction, SampleTradeState } from '@/components/messages/sampleTrades';

// One quiet line for where the trade stands: a small tinted icon, a title and a muted note. No boxes.
const TONES = {
  red: 'bg-red-50 text-red-600',
  green: 'bg-green-50 text-green-600',
  blue: 'bg-blue-50 text-trademate-blue',
  amber: 'bg-amber-50 text-amber-600',
} as const;

function TradeStatusLine({ tone, icon, title, note }: { tone: keyof typeof TONES; icon: React.ReactNode; title: string; note?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TONES[tone]}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        {note && <p className="text-xs text-gray-500">{note}</p>}
      </div>
    </div>
  );
}


interface ItemDisplay {
  id?: string;
  name: string; 
  image: string;
  image_url?: string;
  image_urls?: string[];
  description?: string;
  category?: string;
  condition?: string;
  price_range_min?: number;
  price_range_max?: number;
  tags?: string[];
}

// Name, price, then one quiet "Category · Type · Condition" line, like the item pop-up.
function ItemSummary({ item }: { item: ItemDisplay | undefined }) {
  const price =
    item?.price_range_min || item?.price_range_max
      ? `$${item.price_range_min || 0} - ${item.price_range_max ? `$${item.price_range_max}` : '∞'}`
      : null;
  const facts = [item?.category, item?.tags?.[0], item?.condition].filter(Boolean);
  return (
    <>
      <h3 className="font-semibold text-lg leading-snug">{item?.name}</h3>
      {price && <p data-testid="trade-item-price" className="text-base font-medium mt-0.5">{price}</p>}
      {facts.length > 0 && (
        <p data-testid="trade-item-facts" className="text-sm text-muted-foreground mt-1 capitalize">
          {facts.join(' · ')}
        </p>
      )}
      <p className="text-gray-600 text-sm mt-3 line-clamp-2">{item?.description || item?.name}</p>
    </>
  );
}

interface TradeDetailsTabsProps {
  selectedPair: {
    id: number;
    item1: ItemDisplay;
    item1Items?: ItemDisplay[] | undefined; // Array of all my items when multiple
    item2: ItemDisplay;
    item2Items?: ItemDisplay[] | undefined; // Array of all their items when multiple
    partnerId: string;
    partnerProfile?: {
      id: string;
      username: string;
      avatar_url?: string;
      created_at: string;
      location?: string;
    } | undefined;
  };
  selectedItem: 'item1' | 'item2';
  onSelectItem: (item: 'item1' | 'item2') => void;
  // Made-up chat: the bottom state comes from here and its buttons do nothing.
  sampleState?: SampleTradeState | undefined;
  // Sample chats only: applies a button press locally, never to a real trade
  onSampleAction?: ((action: SampleTradeAction) => void) | undefined;
}

const TradeDetailsTabs: React.FC<TradeDetailsTabsProps> = ({
  selectedPair,
  selectedItem,
  onSelectItem,
  sampleState,
  onSampleAction
}) => {
  const queryClient = useQueryClient();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [currentItemIndex, setCurrentItemIndex] = useState(0); // For navigating between multiple offered items
  const [currentTheirItemIndex, setCurrentTheirItemIndex] = useState(0); // For navigating between multiple their items
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  // Every trade step asks first, Accept included (the owner's choice), even though an Accept can be taken back.
  const [confirming, setConfirming] = useState<'cancel' | 'reject' | 'accept' | 'finalize' | 'take-back' | null>(null);

  // Get current user
  React.useEffect(() => {
    const getCurrentUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setCurrentUserId(session?.user?.id || null);
    };
    getCurrentUser();
  }, []);

  // Use all available item images
  const getItemImages = (item: any) => {
    if (item.image_urls && item.image_urls.length > 0) {
      return item.image_urls;
    } else if (item.image_url) {
      return [item.image_url];
    } else if (item.image) {
      return [item.image];
    }
    return [];
  };

// Helper to convert trade item to ItemDisplay format
const toItemDisplay = (item: any): ItemDisplay | null => {
  if (!item) return null;
  return {
    id: item.id,
    name: item.name || 'Unknown Item',
    image: item.image_url || (item.image_urls?.length > 0 ? item.image_urls[0] : '/placeholder.svg'),
    image_url: item.image_url,
    image_urls: item.image_urls,
    description: item.description,
    category: item.category,
    condition: item.condition,
    price_range_min: item.price_range_min,
    price_range_max: item.price_range_max,
    tags: item.tags
  };
};

// Fetch trade status to check acceptance status
const { data: tradeConversations = [] } = useQuery({
  queryKey: ['trade-conversations'],
  queryFn: fetchUserTradeConversations,
});

const currentTrade = tradeConversations.find((tc: any) => tc.id === selectedPair.partnerId);
const isCurrentUserRequester = sampleState ? sampleState === 'sent' : currentTrade?.requester_id === currentUserId;
const isCurrentUserOwner = currentTrade?.owner_id === currentUserId;
const userRole: 'requester' | 'owner' = isCurrentUserRequester ? 'requester' : 'owner';

// Derive items from fresh currentTrade data, with correct swapping based on user role
// When you're the OWNER: owner_items = YOUR items, requester_items = THEIR items (what they're offering)
// When you're the REQUESTER: requester_items = YOUR items, owner_items = THEIR items (what you want)
const freshMyItems: ItemDisplay[] = React.useMemo(() => {
  if (!currentTrade) return selectedPair.item1Items || [selectedPair.item1];
  
  // My items: if I'm owner, use owner_items; if I'm requester, use requester_items
  const rawItems = isCurrentUserOwner ? currentTrade.owner_items : currentTrade.requester_items;
  if (rawItems && rawItems.length > 0) {
    return rawItems.map(toItemDisplay).filter(Boolean) as ItemDisplay[];
  }
  // Fallback to single item
  const singleItem = isCurrentUserOwner ? currentTrade.owner_item : currentTrade.requester_item;
  const converted = toItemDisplay(singleItem);
  return converted ? [converted] : (selectedPair.item1Items || [selectedPair.item1]);
}, [currentTrade, isCurrentUserOwner, selectedPair]);

const freshTheirItems: ItemDisplay[] = React.useMemo(() => {
  if (!currentTrade) return selectedPair.item2Items || [selectedPair.item2];
  
  // Their items: if I'm owner, use requester_items; if I'm requester, use owner_items
  const rawItems = isCurrentUserOwner ? currentTrade.requester_items : currentTrade.owner_items;
  if (rawItems && rawItems.length > 0) {
    return rawItems.map(toItemDisplay).filter(Boolean) as ItemDisplay[];
  }
  // Fallback to single item
  const singleItem = isCurrentUserOwner ? currentTrade.requester_item : currentTrade.owner_item;
  const converted = toItemDisplay(singleItem);
  return converted ? [converted] : (selectedPair.item2Items || [selectedPair.item2]);
}, [currentTrade, isCurrentUserOwner, selectedPair]);

// Get the current item to display
const myItems = freshMyItems;
const currentMyItem = myItems[currentItemIndex] || myItems[0];
const hasMultipleMyItems = myItems.length > 1;

// Get their items
const theirItems = freshTheirItems;
const currentTheirItem = theirItems[currentTheirItemIndex] || theirItems[0];
const hasMultipleTheirItems = theirItems.length > 1;

const itemImages = getItemImages(currentMyItem);
const theirItemImages = getItemImages(currentTheirItem);

// Always start from the first image when switching items or pairs
React.useEffect(() => {
  setCurrentImageIndex(0);
  setCurrentItemIndex(0);
  setCurrentTheirItemIndex(0);
}, [selectedItem, selectedPair, currentTrade?.id]);

// Navigate between multiple offered items (my items)
const handlePrevItem = () => {
  setCurrentItemIndex((prev) => (prev === 0 ? myItems.length - 1 : prev - 1));
  setCurrentImageIndex(0);
};

const handleNextItem = () => {
  setCurrentItemIndex((prev) => (prev === myItems.length - 1 ? 0 : prev + 1));
  setCurrentImageIndex(0);
};

// Navigate between multiple their items
const handlePrevTheirItem = () => {
  setCurrentTheirItemIndex((prev) => (prev === 0 ? theirItems.length - 1 : prev - 1));
  setCurrentImageIndex(0);
};

const handleNextTheirItem = () => {
  setCurrentTheirItemIndex((prev) => (prev === theirItems.length - 1 ? 0 : prev + 1));
  setCurrentImageIndex(0);
};

  const userAccepted = sampleState
    ? sampleState === 'you-accepted' || sampleState === 'both-accepted'
    : isCurrentUserRequester ? currentTrade?.requester_accepted : currentTrade?.owner_accepted;
  const otherUserAccepted = sampleState
    ? sampleState === 'they-accepted' || sampleState === 'both-accepted'
    : isCurrentUserRequester ? currentTrade?.owner_accepted : currentTrade?.requester_accepted;
  const bothAccepted = userAccepted && otherUserAccepted;
  const isCompleted = sampleState
    ? sampleState === 'completed' || sampleState === 'completed-review'
    : currentTrade?.status === 'completed';
  const isRejected = sampleState ? sampleState === 'rejected' : currentTrade?.status === 'rejected';

  // A sample chat never sits on "Both accepted": like a real trade it shows that for a moment, then completes.
  const sampleActionRef = React.useRef(onSampleAction);
  sampleActionRef.current = onSampleAction;
  React.useEffect(() => {
    if (sampleState !== 'both-accepted') return;
    const timer = window.setTimeout(() => sampleActionRef.current?.('finalize'), 1500);
    return () => window.clearTimeout(timer);
  }, [sampleState, selectedPair.partnerId]);

  // Check review eligibility
  const { data: realReviewEligibility } = useQuery({
    queryKey: ['reviewEligibility', selectedPair.partnerId],
    queryFn: () => checkReviewEligibility(selectedPair.partnerId),
    enabled: isCompleted && !sampleState
  });
  const reviewEligibility = sampleState
    ? { canReview: sampleState === 'completed-review', daysLeft: 5 }
    : realReviewEligibility;

  const acceptTradeMutation = useMutation({
    mutationFn: () => updateTradeAcceptance(selectedPair.partnerId, userRole, true),
    onSuccess: async (updatedTrade) => {
      queryClient.invalidateQueries({ queryKey: ['trade-conversations'] });
      
      // Check if both parties have now accepted by getting fresh data
      const updatedTradeData = await queryClient.fetchQuery({
        queryKey: ['trade-conversations'],
        queryFn: fetchUserTradeConversations,
      });
      
      const freshTrade = updatedTradeData.find((tc: any) => tc.id === selectedPair.partnerId);
      const bothNowAccepted = freshTrade?.requester_accepted && freshTrade?.owner_accepted;
      
      // Send chat message for trade acceptance
      const { data: session } = await supabase.auth.getSession();
      if (session?.session?.user?.id) {
        const messageContent = bothNowAccepted 
          ? "🎉 Trade completed! Both parties have accepted."
          : "✅ I've accepted the trade.";
        
        await supabase.from('trade_messages').insert({
          conversation_id: selectedPair.partnerId,
          sender_id: session.session.user.id,
          message: messageContent
        });
        queryClient.invalidateQueries({ queryKey: ['trade-messages', selectedPair.partnerId] });
      }
      
      if (bothNowAccepted && freshTrade?.status !== 'completed') {
        try {
          await updateTradeStatus(selectedPair.partnerId, 'completed');
          queryClient.invalidateQueries({ queryKey: ['trade-conversations'] });
          // Proactively refresh notifications in case realtime misses
          window.dispatchEvent(new Event('notificationsRefresh'));
          // Toast removed per user preference
        } catch (error) {
          console.error('Error completing trade:', error);
          toast.error('Trade accepted but failed to mark as completed.');
        }
      }
    },
    onError: (error) => {
      console.error('Error accepting trade:', error);
      toast.error('Failed to accept trade. Please try again.');
    },
  });

  const takeBackMutation = useMutation({
    mutationFn: () => takeBackTradeAcceptance(selectedPair.partnerId, userRole),
    onSuccess: async () => {
      const { data: session } = await supabase.auth.getSession();
      if (session?.session?.user?.id) {
        await supabase.from('trade_messages').insert({
          conversation_id: selectedPair.partnerId,
          sender_id: session.session.user.id,
          message: ACCEPTANCE_TAKEN_BACK_MESSAGE
        });
        queryClient.invalidateQueries({ queryKey: ['trade-messages', selectedPair.partnerId] });
      }
      queryClient.invalidateQueries({ queryKey: ['trade-conversations'] });
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: ['trade-conversations'] });
      toast.error(error instanceof Error && error.message === 'TOO_LATE'
        ? "It's too late to take this back. The other person already accepted."
        : "Couldn't take it back. Please try again.");
    },
  });

  const rejectTradeMutation = useMutation({
    mutationFn: () => rejectTrade(selectedPair.partnerId),
    onSuccess: async () => {
      // Send chat message for trade rejection
      const { data: session } = await supabase.auth.getSession();
      if (session?.session?.user?.id) {
        const messageContent = isCurrentUserRequester 
          ? "❌ I've cancelled the trade request."
          : "❌ I've declined the trade request.";
        
        await supabase.from('trade_messages').insert({
          conversation_id: selectedPair.partnerId,
          sender_id: session.session.user.id,
          message: messageContent
        });
        queryClient.invalidateQueries({ queryKey: ['trade-messages', selectedPair.partnerId] });
      }
      
      queryClient.invalidateQueries({ queryKey: ['trade-conversations'] });
    },
    onError: (error) => {
      console.error('Error rejecting trade:', error);
      toast.error('Failed to reject trade. Please try again.');
    },
  });

  // A real trade must not sit on "Both accepted" either: if it is still unfinished after a few
  // seconds (the usual save did not get to complete it), finish it from whoever has it open.
  const acceptSaving = acceptTradeMutation.isPending;
  const stuckTradeId = !sampleState && bothAccepted && !acceptSaving && currentTrade?.status === 'pending' ? currentTrade.id : null;
  React.useEffect(() => {
    if (!stuckTradeId) return;
    const timer = window.setTimeout(() => {
      completeAcceptedTrade(stuckTradeId)
        .then(() => queryClient.invalidateQueries({ queryKey: ['trade-conversations'] }))
        .catch((error) => console.error('Error completing accepted trade:', error));
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [stuckTradeId, queryClient]);

  const handleAcceptTrade = () => {
    if (sampleState) {
      onSampleAction?.('accept');
      return;
    }
    acceptTradeMutation.mutate();
  };

  const handleRejectTrade = () => {
    if (sampleState) return onSampleAction?.('reject');
    rejectTradeMutation.mutate();
  };

  const handleTakeBack = () => {
    if (sampleState) return onSampleAction?.('take-back');
    takeBackMutation.mutate();
  };

  const handleOpenReviewModal = () => {
    setShowReviewModal(true);
  };

  const handlePrevImage = () => {
    setCurrentImageIndex((prev) => (prev === 0 ? itemImages.length - 1 : prev - 1));
  };

  const handleNextImage = () => {
    setCurrentImageIndex((prev) => (prev === itemImages.length - 1 ? 0 : prev + 1));
  };

  const handlePrevTheirImage = () => {
    setCurrentImageIndex((prev) => (prev === 0 ? theirItemImages.length - 1 : prev - 1));
  };

  const handleNextTheirImage = () => {
    setCurrentImageIndex((prev) => (prev === theirItemImages.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="p-4 bg-white flex flex-col h-full max-w-md mx-auto">
      
      {/* Item Selector with consistent height and perfect alignment */}
      <div className="mb-4">
        <div className="flex gap-3">
          <button
            onClick={() => onSelectItem('item2')}
            className={`flex-1 h-8 md:h-12 rounded-lg border text-sm font-medium transition-colors flex items-center justify-center ${
              selectedItem === 'item2' 
                ? 'bg-trademate-blue/10 border-trademate-blue text-trademate-blue' 
                : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
            }`}
          >
            Their Item
          </button>
          <button
            onClick={() => onSelectItem('item1')}
            className={`flex-1 h-8 md:h-12 rounded-lg border text-sm font-medium transition-colors flex items-center justify-center ${
              selectedItem === 'item1' 
                ? 'bg-trademate-blue/10 border-trademate-blue text-trademate-blue' 
                : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
            }`}
          >
            Your Item
          </button>
        </div>
      </div>
      
      {/* Item Details Content */}
      <div className="flex-1 flex flex-col">
        {selectedItem === 'item1' ? (
          <div className="bg-white rounded-lg overflow-hidden">
            {/* Item Image with Navigation */}
            <div className="relative bg-gray-100 w-full aspect-[4/3]">
              <img 
                src={itemImages[currentImageIndex]} 
                alt={currentMyItem?.name} 
                className="w-full h-full object-cover"
              />
              
              {/* Item Navigation (for multiple items) - overlaid on image */}
              {hasMultipleMyItems && (
                <>
                  <button
                    onClick={handlePrevItem}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                    aria-label="Previous item"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-700" />
                  </button>
                  <button
                    onClick={handleNextItem}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                    aria-label="Next item"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-700" />
                  </button>
                  <div
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-black/40 px-2 py-1.5 backdrop-blur-xs"
                    role="status"
                    aria-label={`${currentItemIndex + 1} of ${myItems.length}`}
                  >
                    {myItems.map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 rounded-full transition-all ${i === currentItemIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`}
                      />
                    ))}
                  </div>
                </>
              )}

              {/* Image Navigation (for multiple images of same item) */}
              {itemImages.length > 1 && !hasMultipleMyItems && (
                <>
                  <button
                    onClick={handlePrevImage}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-700" />
                  </button>
                  <button
                    onClick={handleNextImage}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                    aria-label="Next image"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-700" />
                  </button>
                </>
              )}

              {/* Image Counter - show for multiple images */}
              {itemImages.length > 1 && (
                <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs rounded-full px-2 py-1">
                  {currentImageIndex + 1}/{itemImages.length}
                </div>
              )}
            </div>
            
            {/* Item Details */}
            <div className="p-4 h-[160px] md:h-[200px] overflow-hidden">
              <ItemSummary item={currentMyItem} />
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg overflow-hidden">
            {/* Their Item Image with Navigation */}
            <div className="relative bg-gray-100 w-full aspect-[4/3]">
              <img 
                src={theirItemImages[currentImageIndex]} 
                alt={currentTheirItem?.name} 
                className="w-full h-full object-cover"
              />
              
              {/* Item Navigation (for multiple their items) - overlaid on image */}
              {hasMultipleTheirItems && (
                <>
                  <button
                    onClick={handlePrevTheirItem}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                    aria-label="Previous item"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-700" />
                  </button>
                  <button
                    onClick={handleNextTheirItem}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                    aria-label="Next item"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-700" />
                  </button>
                  <div
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-black/40 px-2 py-1.5 backdrop-blur-xs"
                    role="status"
                    aria-label={`${currentTheirItemIndex + 1} of ${theirItems.length}`}
                  >
                    {theirItems.map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 rounded-full transition-all ${i === currentTheirItemIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`}
                      />
                    ))}
                  </div>
                </>
              )}

              {/* Image Navigation (for multiple images of same item) */}
              {theirItemImages.length > 1 && !hasMultipleTheirItems && (
                <>
                  <button
                    onClick={handlePrevTheirImage}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-700" />
                  </button>
                  <button
                    onClick={handleNextTheirImage}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                    aria-label="Next image"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-700" />
                  </button>
                </>
              )}
              
              {/* Image Counter */}
              {theirItemImages.length > 1 && (
                <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs rounded-full px-2 py-1">
                  {currentImageIndex + 1}/{theirItemImages.length}
                </div>
              )}
            </div>
            
            {/* Their Item Details */}
            <div className="p-4 h-[160px] md:h-[200px] overflow-hidden">
              <ItemSummary item={currentTheirItem} />
            </div>
          </div>
        )}
        
        {/* Action buttons at the bottom or status display */}
        <div
          data-testid="trade-bottom"
          className="mt-4 md:mt-auto pt-4 pb-6 border-t border-gray-200"
        >
          {isRejected ? (
            <TradeStatusLine tone="red" icon={<X className="h-4 w-4" />} title="Trade Rejected" note="This request is closed." />
          ) : isCompleted ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <TradeStatusLine tone="green" icon={<Check className="h-4 w-4" />} title="Trade Completed" />
                <Link
                  to={sampleState ? '/trades' : `/trades#trade-${selectedPair.partnerId}`}
                  className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-trademate-blue hover:underline"
                >
                  View in Trades
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
              {reviewEligibility?.canReview && (
                <Button 
                  onClick={handleOpenReviewModal}
                  className="w-full bg-trademate-blue hover:bg-trademate-blue/90"
                >
                  <Star className="w-4 h-4 mr-2" />
                  Leave Review ({reviewEligibility.daysLeft} days left)
                </Button>
              )}
            </div>
          ) : bothAccepted ? (
            <TradeStatusLine tone="blue" icon={<Loader2 className="h-4 w-4 animate-spin" />} title="Both accepted" note="Saving your agreement…" />
          ) : userAccepted ? (
            <div className="space-y-3">
              <TradeStatusLine tone="amber" icon={<Clock className="h-4 w-4" />} title="You accepted" note="Waiting for the other person to accept." />
              {(sampleState || canTakeBackAcceptance({ status: currentTrade?.status ?? null, youAccepted: userAccepted, otherAccepted: otherUserAccepted })) && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setConfirming('take-back')}
                  disabled={takeBackMutation.isPending}
                >
                  <Undo2 className="w-4 h-4 mr-1" />
                  Take it back
                </Button>
              )}
            </div>
          ) : otherUserAccepted ? (
            <div className="space-y-3">
              <TradeStatusLine tone="blue" icon={<Bell className="h-4 w-4" />} title="They accepted" note="It's your turn to respond." />
              <div className="grid grid-cols-2 gap-2">
                <Button 
                  variant="outline" 
                  className="w-full text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => setConfirming('reject')}
                  disabled={rejectTradeMutation.isPending}
                >
                  <X className="w-4 h-4 mr-1" />
                  Reject
                </Button>
                <Button 
                  className="w-full bg-trademate-blue hover:bg-trademate-blue/90"
                  onClick={() => setConfirming('finalize')}
                  disabled={acceptTradeMutation.isPending}
                >
                  <Check className="w-4 h-4 mr-1" />
                  {acceptTradeMutation.isPending ? 'Finalizing...' : 'Finalize'}
                </Button>
              </div>
            </div>
          ) : isCurrentUserRequester ? (
            // Requester can only cancel; to offer different items they send a new request
            <div className="grid grid-cols-1 gap-3">
              <Button 
                variant="outline" 
                className="w-full text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => setConfirming('cancel')}
                disabled={rejectTradeMutation.isPending}
              >
                <X className="w-4 h-4 mr-2" />
                {rejectTradeMutation.isPending ? 'Cancelling...' : 'Cancel request'}
              </Button>
            </div>
          ) : (
            // Receiver sees Reject and Accept buttons
            <div className="grid grid-cols-2 gap-2">
              <Button 
                variant="outline" 
                className="w-full text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => setConfirming('reject')}
                disabled={rejectTradeMutation.isPending}
              >
                <X className="w-4 h-4 mr-1" />
                <span className="hidden sm:inline">{rejectTradeMutation.isPending ? 'Rejecting...' : 'Reject'}</span>
              </Button>
              <Button 
                className="w-full bg-trademate-blue hover:bg-trademate-blue/90"
                onClick={() => setConfirming('accept')}
                disabled={acceptTradeMutation.isPending}
              >
                <Check className="w-4 h-4 mr-1" />
                <span className="hidden sm:inline">{acceptTradeMutation.isPending ? 'Accepting...' : 'Accept'}</span>
              </Button>
            </div>
          )}
        </div>
        
        {/* Review Modal */}
        {showReviewModal && selectedPair.partnerProfile && (
          <ReviewModal
            isOpen={showReviewModal}
            onClose={() => setShowReviewModal(false)}
            tradeConversationId={selectedPair.partnerId}
            revieweeId={selectedPair.partnerProfile.id}
            revieweeName={selectedPair.partnerProfile.username}
            onSampleSubmit={sampleState ? () => onSampleAction?.('review') : undefined}
          />
        )}

        {/* Are-you-sure pop-up for cancelling, rejecting and finalizing */}
        <Dialog open={confirming !== null} onOpenChange={(open) => { if (!open) setConfirming(null); }}>
          <DialogContent data-testid="trade-confirm">
            <DialogHeader>
              <DialogTitle>
                {confirming === 'finalize' ? 'Finalize this trade?' : confirming === 'accept' ? 'Accept this trade?' : confirming === 'take-back' ? 'Take back your acceptance?' : confirming === 'reject' ? 'Reject this trade?' : 'Cancel trade request?'}
              </DialogTitle>
              <DialogDescription>
                {confirming === 'finalize'
                  ? "The other person has already accepted, so this completes the trade. This can't be undone."
                  : confirming === 'accept'
                    ? 'The trade completes once the other person accepts too. Until then you can take it back.'
                  : confirming === 'take-back'
                    ? 'The other person will see that you took it back. You can accept again later.'
                  : confirming === 'reject'
                    ? "The other person will see that you rejected it. This can't be undone."
                    : 'Are you sure you want to cancel this trade request? This action cannot be undone.'}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirming(null)}>
                {confirming === 'finalize' || confirming === 'accept' ? 'Not yet' : confirming === 'take-back' ? 'Stay accepted' : 'Keep trade'}
              </Button>
              <Button
                className={confirming === 'finalize' || confirming === 'accept' ? 'bg-trademate-blue hover:bg-trademate-blue/90 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}
                onClick={() => {
                  const step = confirming;
                  setConfirming(null);
                  if (step === 'finalize' || step === 'accept') handleAcceptTrade();
                  else if (step === 'take-back') handleTakeBack();
                  else handleRejectTrade();
                }}
              >
                {confirming === 'finalize' ? 'Yes, finalize' : confirming === 'accept' ? 'Yes, accept' : confirming === 'take-back' ? 'Yes, take it back' : confirming === 'reject' ? 'Yes, reject' : 'Yes, cancel'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        
      </div>
    </div>
  );
};

export default TradeDetailsTabs;
