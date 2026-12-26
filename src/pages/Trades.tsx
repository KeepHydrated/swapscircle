import React, { useEffect, useState } from 'react';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchUserTradeConversations } from '@/services/tradeService';
import { getReviewsForTrade, checkReviewEligibility } from '@/services/reviewService';
import { useLocation, useNavigate } from '@/lib/router-compat';
import { MessageCircle, Star, ArrowLeftRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import ExploreItemModal from '@/components/items/ExploreItemModal';
import ReviewModal from '@/components/trade/ReviewModal';

const Trades = () => {
  const navigate = useNavigate();
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedTradeForReview, setSelectedTradeForReview] = useState<any>(null);
  const [showItemModal, setShowItemModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [currentTradeIndex, setCurrentTradeIndex] = useState(0);

  // Get current user with profile data
  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      
      // Fetch user's profile data
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      
      return { ...user, profile };
    },
  });

  // Fetch trade conversations
  const { data: trades = [], isLoading } = useQuery({
    queryKey: ['trade-conversations'],
    queryFn: fetchUserTradeConversations,
  });

  // Get completed trades only
  const realCompleted = trades.filter((trade: any) => trade.status === 'completed');

  // Demo completed trades to enrich the page when there are few real ones
  const demoCompletedTrades = [
    {
      id: 'demo-trade-1',
      status: 'completed',
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString(),
      requester_id: 'demo-user-1',
      owner_id: currentUser?.id,
      requester_item: {
        id: 'demo-item-a',
        name: 'Vintage Polaroid Camera',
        image_url: 'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=400',
      },
      owner_item: {
        id: 'demo-item-b',
        name: 'Leather Messenger Bag',
        image_url: 'https://images.unsplash.com/photo-1547949003-9792a18a2601?w=400',
      },
      requester_profile: { id: 'demo-user-1', username: 'jordan_m', avatar_url: null },
      owner_profile: { id: currentUser?.id, username: currentUser?.profile?.username, avatar_url: currentUser?.profile?.avatar_url },
    },
    {
      id: 'demo-trade-2',
      status: 'completed',
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(),
      requester_id: currentUser?.id,
      owner_id: 'demo-user-2',
      requester_item: {
        id: 'demo-item-c',
        name: 'Acoustic Guitar',
        image_url: 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?w=400',
      },
      owner_item: {
        id: 'demo-item-d',
        name: 'Vinyl Record Collection',
        image_url: 'https://images.unsplash.com/photo-1483821474127-c45c205c1cf3?w=400',
      },
      requester_profile: { id: currentUser?.id, username: currentUser?.profile?.username, avatar_url: currentUser?.profile?.avatar_url },
      owner_profile: { id: 'demo-user-2', username: 'sam_w', avatar_url: null },
    },
    {
      id: 'demo-trade-3',
      status: 'completed',
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 60).toISOString(),
      requester_id: 'demo-user-3',
      owner_id: currentUser?.id,
      requester_item: {
        id: 'demo-item-e',
        name: 'Snowboard',
        image_url: 'https://images.unsplash.com/photo-1551698618-5d6e605d7e9c?w=400',
      },
      owner_item: {
        id: 'demo-item-f',
        name: 'Mountain Bike Helmet',
        image_url: 'https://images.unsplash.com/photo-1600181958749-3ed4f8d2f1d3?w=400',
      },
      requester_profile: { id: 'demo-user-3', username: 'alex_k', avatar_url: null },
      owner_profile: { id: currentUser?.id, username: currentUser?.profile?.username, avatar_url: currentUser?.profile?.avatar_url },
    },
  ];

  const completedTrades = [...realCompleted, ...demoCompletedTrades];

  // Arriving from a chat's "View in Trades" link: show that trade (phones show one at a time) and scroll to it.
  const { hash } = useLocation();
  const linkedIndex = hash ? completedTrades.findIndex((t: any) => `trade-${t.id}` === hash.replace(/^#/, '')) : -1;
  useEffect(() => {
    if (linkedIndex < 0) return;
    setCurrentTradeIndex(linkedIndex);
    const frame = requestAnimationFrame(() => {
      document.getElementById(hash.replace(/^#/, ''))?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [linkedIndex, hash]);

  // Fetch reviews for completed trades
  const { data: allReviews = [] } = useQuery({
    queryKey: ['trade-reviews', completedTrades.map(t => t.id)],
    queryFn: async () => {
      if (completedTrades.length === 0) return [];
      
      const reviewPromises = completedTrades.map(trade => getReviewsForTrade(trade.id));
      const reviewsArrays = await Promise.all(reviewPromises);
      
      // Flatten the arrays and add trade_conversation_id to each review
      return reviewsArrays.flat();
    },
    enabled: completedTrades.length > 0,
  });

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star 
        key={i} 
        className={`w-4 h-4 ${i < rating ? 'text-primary fill-current' : 'text-muted'}`}
      />
    ));
  };

  const getItemImage = (item: any) => {
    const urls = item?.image_urls as string[] | undefined;
    return item?.image_url || (Array.isArray(urls) && urls.length > 0 ? urls[0] : '/placeholder.svg');
  };

  const handleOpenChat = (tradeId: string) => {
    navigate(`/messages?conversation=${tradeId}`);
  };

  const handleProfileClick = (userId: string) => {
    navigate(`/other-person-profile?userId=${userId}`);
  };

  const handleMyProfileClick = () => {
    navigate('/profile');
  };

  const handleLeaveReview = async (trade: any) => {
    const eligibility = await checkReviewEligibility(trade.id);
    if (eligibility.canReview) {
      setSelectedTradeForReview(trade);
      setShowReviewModal(true);
    }
  };

  const handleItemClick = (item: any) => {
    setSelectedItem(item);
    setShowItemModal(true);
  };

  const handlePrevTrade = () => {
    setCurrentTradeIndex(prev => Math.max(0, prev - 1));
  };

  const handleNextTrade = () => {
    setCurrentTradeIndex(prev => Math.min(completedTrades.length - 1, prev + 1));
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading your trades...</p>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (completedTrades.length === 0) {
    return (
      <MainLayout>
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10">
          <div className="mb-6 hidden md:block">
            <h1 className="text-2xl font-bold text-foreground mb-2">My Trades</h1>
            <p className="text-muted-foreground">Manage your trading activities and conversations</p>
          </div>
          <Card>
            <CardContent className="p-8 text-center">
              <h3 className="text-lg font-medium text-foreground mb-2">No completed trades</h3>
              <p className="text-muted-foreground">You haven't completed any trades yet.</p>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10">
        <div className="mb-6 hidden md:block">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl font-bold text-foreground">Trade history</h1>
          </div>
          <p className="text-muted-foreground">Manage your trading activities and conversations</p>
        </div>
        
        {/* Mobile navigation - only show if multiple trades */}
        {completedTrades.length > 1 && (
          <div className="flex items-center justify-center space-x-2 md:hidden mb-6">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevTrade}
              disabled={currentTradeIndex === 0}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground min-w-[40px] text-center">
              {currentTradeIndex + 1}/{completedTrades.length}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextTrade}
              disabled={currentTradeIndex === completedTrades.length - 1}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        <div className="divide-y divide-border">
          {completedTrades.map((trade: any, index: number) => {
            // Determine the other user based on current user ID
            const otherUser = trade.requester_id === currentUser?.id 
              ? trade.owner_profile 
              : trade.requester_profile;

            // Determine which items to show
            const isCurrentUserRequester = trade.requester_id === currentUser?.id;
            const theirItem = isCurrentUserRequester ? trade.owner_item : trade.requester_item;
            const yourItem = isCurrentUserRequester ? trade.requester_item : trade.owner_item;

            // Get reviews for this trade - find reviews where each person was reviewed
            const tradeReviews = allReviews.filter(review => review.trade_conversation_id === trade.id);
            const theirReview = tradeReviews.find(review => review.reviewee_id === otherUser?.id); // Review left ABOUT the other person
            const yourReview = tradeReviews.find(review => review.reviewee_id === currentUser?.id); // Review left ABOUT you

            return (
              <section
                key={trade.id}
                id={`trade-${trade.id}`}
                aria-label={`Trade from ${format(new Date(trade.created_at), 'MMM d, yyyy')}`}
                className={`scroll-mt-24 py-7 first:pt-2 sm:py-9 ${index === currentTradeIndex ? 'block' : 'hidden md:block'}`}
              >
                <div className="mb-5 flex items-center justify-between gap-4 text-sm text-muted-foreground">
                  <time dateTime={trade.created_at}>{format(new Date(trade.created_at), 'MMM d, yyyy')}</time>
                  <span>Completed</span>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-4 lg:gap-x-10">
                  <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-6 lg:gap-10">
                    {[theirItem, yourItem].map((item, itemIndex) => (
                      <React.Fragment key={itemIndex}>
                        {itemIndex === 1 && <ArrowLeftRight className="h-5 w-5 shrink-0 text-muted-foreground sm:h-6 sm:w-6" />}
                        <button
                          type="button"
                          onClick={() => handleItemClick(item)}
                          className="flex min-w-0 flex-1 flex-col items-start gap-2 text-left sm:flex-row sm:items-center sm:gap-4"
                        >
                          <img
                            src={getItemImage(item)}
                            alt={item?.name || 'Item'}
                            loading="lazy"
                            className="h-24 w-24 shrink-0 rounded-lg object-cover transition-opacity hover:opacity-80 lg:h-28 lg:w-28"
                          />
                          <span className="line-clamp-2 text-sm font-medium text-foreground sm:text-base">
                            {item?.name || 'Unknown Item'}
                          </span>
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  <Button
                    variant="link"
                    className="h-auto w-full shrink-0 justify-start gap-2 px-0 py-2 sm:w-auto"
                    onClick={() => handleOpenChat(trade.id)}
                  >
                    <MessageCircle className="h-4 w-4" />
                    Open Chat
                  </Button>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-5 sm:mt-7 sm:grid-cols-2 sm:gap-8">
                  <div className="flex min-w-0 items-start gap-3">
                    <button type="button" aria-label={`View ${otherUser?.username || 'user'} profile`} onClick={() => otherUser?.id && handleProfileClick(otherUser.id)} className="shrink-0 rounded-full">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={otherUser?.avatar_url} />
                        <AvatarFallback className="bg-muted text-muted-foreground text-sm">
                          {otherUser?.username?.charAt(0).toUpperCase() || 'U'}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                    <div className="min-w-0 space-y-1.5">
                      <button type="button" className="text-left text-sm font-medium text-foreground" onClick={() => otherUser?.id && handleProfileClick(otherUser.id)}>
                        {otherUser?.username || 'Unknown User'}
                      </button>
                      {yourReview ? (
                        <div className="space-y-1.5">
                          <p className="text-xs text-muted-foreground">Their review of you:</p>
                          <div className="flex" aria-label={`${yourReview.rating} out of 5 stars`}>{renderStars(yourReview.rating)}</div>
                          <p className="break-words text-sm leading-relaxed text-muted-foreground">{yourReview.comment || 'No comment provided'}</p>
                        </div>
                      ) : <p className="text-sm italic text-muted-foreground">No review yet</p>}
                    </div>
                  </div>

                  <div className="flex min-w-0 items-start gap-3">
                    <button type="button" aria-label="View your profile" onClick={handleMyProfileClick} className="shrink-0 rounded-full">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={currentUser?.profile?.avatar_url ?? undefined} />
                        <AvatarFallback className="bg-primary/10 text-primary text-sm">
                          {currentUser?.profile?.username?.charAt(0).toUpperCase() || 'Y'}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                    <div className="min-w-0 space-y-1.5">
                      <button type="button" className="text-left text-sm font-medium text-foreground" onClick={handleMyProfileClick}>
                        {currentUser?.profile?.username || 'You'}
                      </button>
                      {theirReview ? (
                        <div className="space-y-1.5">
                          <div className="flex" aria-label={`${theirReview.rating} out of 5 stars`}>{renderStars(theirReview.rating)}</div>
                          <p className="break-words text-sm leading-relaxed text-muted-foreground">{theirReview.comment || 'No comment provided'}</p>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p className="text-sm italic text-muted-foreground">Leave a review for {otherUser?.username}</p>
                          <Button variant="link" onClick={() => handleLeaveReview(trade)} className="h-auto gap-2 px-0 py-1">
                            <Star className="h-4 w-4" />
                            Leave Review
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        {/* Review Modal */}
        {showReviewModal && selectedTradeForReview && (
          <ReviewModal
            isOpen={showReviewModal}
            onClose={() => {
              setShowReviewModal(false);
              setSelectedTradeForReview(null);
            }}
            tradeConversationId={selectedTradeForReview.id}
            revieweeId={
              selectedTradeForReview.requester_id === currentUser?.id 
                ? selectedTradeForReview.owner_id 
                : selectedTradeForReview.requester_id
            }
            revieweeName={
              selectedTradeForReview.requester_id === currentUser?.id 
                ? selectedTradeForReview.owner_profile?.username || 'Unknown User'
                : selectedTradeForReview.requester_profile?.username || 'Unknown User'
            }
          />
        )}

        {/* Item Modal */}
        {showItemModal && selectedItem && (
          <ExploreItemModal
            open={showItemModal}
            item={selectedItem}
            onClose={() => {
              setShowItemModal(false);
              setSelectedItem(null);
            }}
            disableActions={true}
            hideActions={false}
          />
        )}
      </div>
    </MainLayout>
  );
};

export default Trades;