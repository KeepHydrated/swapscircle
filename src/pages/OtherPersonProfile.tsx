import { profileShareUrl } from "@/lib/profile-url";
import { getOtherPersonItems } from '@/data/otherPersonProfileData';
import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from '@/lib/router-compat';
import { createPortal } from 'react-dom';
import MainLayout from '@/components/layout/MainLayout';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ProfileHeader from '@/components/profile/ProfileHeader';
import FollowButton from '@/components/profile/FollowButton';
import FollowSheet, { type FollowKind } from '@/components/profile/FollowSheet';
import { fetchFollowCounts } from '@/lib/follows';
import { ReportButton } from '@/components/profile/ReportButton';
import BlockUserButton from '@/components/profile/BlockUserButton';
import { Star, UserX, MoreVertical, Calendar, Repeat, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MatchItem } from '@/types/item';
import { useIsMobile } from '@/hooks/use-mobile';
import ExploreItemModal from '@/components/items/ExploreItemModal';
import { otherPersonProfileData } from '@/data/otherPersonProfileData';
import ReviewsSheet from '@/components/profile/ReviewsSheet';
import OtherProfileTabContent from '@/components/profile/OtherProfileTabContent';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useSearchParams } from '@/lib/router-compat';
import { supabase } from '@/integrations/supabase/client';
import { likeItem, unlikeItem, isItemLiked, fetchUserReviews } from '@/services/authService';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { blockingService } from '@/services/blockingService';
import { ReportItemModal } from '@/components/items/ReportItemModal';
import { ReportModal } from '@/components/profile/ReportModal';
import { rejectItem, getUserRejectedItems } from '@/services/rejectionService';
import { useItemsInActiveTrades } from '@/hooks/useItemsInActiveTrades';

interface OtherPersonProfileProps {
  profileUserId?: string;
  embedded?: boolean;
}

const OtherPersonProfile: React.FC<OtherPersonProfileProps> = ({ profileUserId, embedded = false }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const userId = profileUserId || searchParams.get('userId');
  const ProfileLayout = embedded ? React.Fragment : MainLayout;
  
  // State for profile data and loading
  const [profileData, setProfileData] = useState({
    ...otherPersonProfileData,
    avatar_url: undefined as string | undefined,
    followingCount: 0,
    tradesCompleted: 0
  });
  const [isLoading, setIsLoading] = useState(!!userId); // Only show loading if we have a userId to fetch
  const [userItems, setUserItems] = useState<any[]>([]);
  const [userReviews, setUserReviews] = useState<any[]>([]);
  const { itemsInActiveTrades } = useItemsInActiveTrades();

  // Sticky tabs bar: show mini profile pic when the bar sticks under the header
  const [tabsStuck, setTabsStuck] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => {
      const sentinel = sentinelRef.current;
      if (!sentinel) return;
      const stuck = sentinel.getBoundingClientRect().top <= 64;
      setTabsStuck(stuck);
      if (!stuck) setSummaryOpen(false);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [isLoading]);

  // Close the summary dropdown when clicking/tapping anywhere outside it
  useEffect(() => {
    if (!summaryOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const overlay = overlayRef.current;
      if (overlay && e.target instanceof Node && overlay.contains(e.target)) return;
      setSummaryOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [summaryOpen]);

  const summaryAvatar = profileData.avatar_url && profileData.avatar_url !== '/placeholder.svg'
    ? profileData.avatar_url
    : undefined;

  
  // Convert items to MatchItems and add liked property, filtering out items in active trades.
  // The admin panel lists every item, including ones in a trade with the admin's own account.
  const inTradeWithViewer = embedded ? 0 : userItems.filter(item => itemsInActiveTrades.has(item.id)).length;
  const itemsAsMatchItems: MatchItem[] = userItems
    .filter(item => embedded || !itemsInActiveTrades.has(item.id))
    .map(item => ({
      ...item, 
      image: (Array.isArray(item.image_urls) && item.image_urls.length > 0 ? item.image_urls[0] : (item.image_url || item.image)), // Prefer first image_url from array, then single url, then legacy image
      liked: false
    }));
  
  // Fetch profile data if userId is provided
  useEffect(() => {
    const fetchProfile = async () => {
      if (!userId) {
        setIsLoading(false);
        return;
      }

      // Sample (non-UUID) profiles show sample items only
      if (!/^[0-9a-f-]{36}$/i.test(userId)) {
        setUserItems(getOtherPersonItems());
        setIsLoading(false);
        return;
      }

      if (!user) {
        return; // Wait for auth to load
      }

      try {
        // Check if the user has blocked us (but allow viewing users we've blocked)
        const isBlockedByUser = await blockingService.isCurrentUserBlockedBy(userId);
        
        if (isBlockedByUser) {
          // Redirect back if they blocked us
          toast.error("This profile is not accessible");
          navigate(-1);
          return;
        }
        
        // Fetch profile data after blocking check passes
        setIsLoading(true);
        console.log('Fetching profile for userId:', userId);
        
        // Use auth context instead of direct supabase call
        const currentUser = user;
        setCurrentUserId(currentUser?.id || null);

        // Check friend status if user is logged in
        if (currentUser) {
          // Check blocking status
          const userIsBlocked = await blockingService.isUserBlocked(userId);
          setIsUserBlocked(userIsBlocked);

          // Whether the signed-in person follows them
          const { data: followRows } = await supabase
            .from('profile_follows')
            .select('follower_id')
            .eq('follower_id', currentUser.id)
            .eq('following_id', userId)
            .limit(1);
          setIsFriend(Boolean(followRows && followRows.length > 0));
        }

        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        
        const { data: itemsData, error: itemsError } = await supabase
          .from('items')
          .select('*')
          .eq('user_id', userId)
          .eq('is_hidden', false) // Only show non-hidden items
          .eq('status', 'published') // Only show published items, exclude removed
          .eq('is_available', true) // Hide items traded away
          .is('removed_at', null); // Only show non-removed items
        
        if (profileError) {
          console.error('Error fetching profile:', profileError);
          setIsLoading(false);
          return;
        }
        
        if (itemsError) {
          console.error('Error fetching items:', itemsError);
        }
        
        if (profileData) {
          console.log('Fetched profile data:', profileData);
          
          // Fetch reviews for this user
          const reviews = await fetchUserReviews(userId);
          console.log('Fetched reviews:', reviews);
          setUserReviews(reviews);
          
          // Calculate average rating from reviews
          let averageRating = 0;
          if (reviews.length > 0) {
            const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
            averageRating = Math.round((totalRating / reviews.length) * 10) / 10;
          }
          
          const follows = await fetchFollowCounts(userId).catch(() => ({ followers: 0, following: 0 }));

          setProfileData({
            name: profileData.username || profileData.name || 'Unknown User',
            description: profileData.bio || 'No bio available',
            rating: averageRating,
            reviewCount: reviews.length,
            tradesCompleted: 0,
            location: profileData.location || '',
            memberSince: new Date(profileData.created_at).getFullYear().toString(),
            friendCount: follows.followers,
            followingCount: follows.following,
            avatar_url: profileData.avatar_url ?? undefined
          });
        }
        
        if (itemsData) {
          console.log('🔍 JOHN2 PROFILE: Fetched items data:', itemsData);
          setUserItems(itemsData);
          
          // Load liked status for each item if user is logged in
          if (currentUser) {
            const likedStatus: Record<string, boolean> = {};
            const selectedId = localStorage.getItem('selectedUserItemId') || undefined;
            for (const item of itemsData) {
              try {
                const liked = await isItemLiked(item.id, selectedId as string | undefined);
                likedStatus[item.id] = liked;
              } catch (e) {
                likedStatus[item.id] = false;
              }
            }
            setLikedItems(likedStatus);
          }
        }
      } catch (error) {
        console.error('Error fetching profile or checking blocking:', error);
        toast.error("Unable to access profile");
        navigate(-1);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchProfile();
  }, [userId, authLoading, user]);

  // State for active tab
  const [activeTab, setActiveTab] = useState('available');
  
  // Reset tab to 'available' when userId changes
  useEffect(() => {
    setActiveTab('available');
    setReviewsOpen(false);
  }, [userId]);
  // State for popup
  const [popupItem, setPopupItem] = useState<MatchItem | null>(null);
  const [popupMatchData, setPopupMatchData] = useState<{ id: string; image: string } | null>(null);
  const [reportModal, setReportModal] = useState<{ id: string; name: string } | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [followKind, setFollowKind] = useState<FollowKind | null>(null);
  // Reviews open in a side panel from the rating beside the name; there is no Reviews tab.
  const [reviewsOpen, setReviewsOpen] = useState(false);
  // After following or unfollowing, the counts on the profile follow suit.
  const handleFollowChange = (following: boolean) => {
    setIsFriend(following);
    if (!userId) return;
    fetchFollowCounts(userId)
      .then((counts) => setProfileData((prev) => ({ ...prev, friendCount: counts.followers, followingCount: counts.following })))
      .catch(() => undefined);
  };
  // Track index of the popup item among visible items for navigation arrows
  const [currentPopupIndex, setCurrentPopupIndex] = useState<number>(0);

  
  // State to track liked items
  const [likedItems, setLikedItems] = useState<Record<string, boolean>>({});
  const [rejectedForSelected, setRejectedForSelected] = useState<Set<string>>(new Set());
  // Listen for like updates from other pages (e.g., Home) and update UI
  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ itemId: string; liked: boolean }>;
      const detail: any = ce.detail || {};
      const itemId = detail.itemId as string | undefined;
      const liked = !!detail.liked;
      if (!itemId) return;
      // Only update if the item belongs to this profile
      if (userItems.some(item => item.id === itemId)) {
        setLikedItems(prev => ({ ...prev, [itemId]: liked }));
      }
    };
    window.addEventListener('likedItemsChanged', handler as EventListener);
    return () => window.removeEventListener('likedItemsChanged', handler as EventListener);
  }, [userItems]);
  // Whether the signed-in person follows this profile
  const [isFriend, setIsFriend] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isUserBlocked, setIsUserBlocked] = useState(false);
  const isMobile = useIsMobile();

  // Function to navigate to specific tab
  const navigateToTab = (tabValue: string) => {
    setActiveTab(tabValue);
  };

  // Handle popup close
  const handlePopupClose = () => {
    setPopupItem(null);
    setPopupMatchData(null);
  };
  
  // Handle like item in popup
  const handlePopupLikeClick = (item: MatchItem) => {
    handleLikeItem(item.id);
    setPopupItem(null);
    setPopupMatchData(null);
  };
  
  // Handle setting popup item with match data
  const handleSetPopupItem = (item: MatchItem | null, matchData?: { id: string; image: string } | null) => {
    setPopupItem(item);
    setPopupMatchData(matchData || null);
  };

  // State for selected item from homepage
  const [selectedItemIdFromHomepage, setSelectedItemIdFromHomepage] = useState<string | null>(null);

  // Fetch the selected item from localStorage and keep it updated
  useEffect(() => {
    const updateSelectedItem = () => {
      const storedSelectedItem = localStorage.getItem('selectedUserItemId');
      console.log('🔍 OtherPersonProfile - Retrieved selectedUserItemId from localStorage:', storedSelectedItem);
      if (storedSelectedItem) {
        setSelectedItemIdFromHomepage(storedSelectedItem);
      }
    };

    // Update initially
    updateSelectedItem();

    // Listen for storage changes (when user selects different item on homepage)
    window.addEventListener('storage', updateSelectedItem);

    // Also listen for a custom event in case the change happens in the same tab
    window.addEventListener('selectedItemChanged', updateSelectedItem);

    return () => {
      window.removeEventListener('storage', updateSelectedItem);
      window.removeEventListener('selectedItemChanged', updateSelectedItem);
    };
  }, []);
  useEffect(() => {
    const refresh = async () => {
      if (!userItems || userItems.length === 0) {
        setRejectedForSelected(new Set());
        return;
      }
      const map: Record<string, boolean> = {};
      for (const item of userItems) {
        try {
          const liked = await isItemLiked(item.id, selectedItemIdFromHomepage || undefined);
          map[item.id] = liked;
        } catch (e) {
          map[item.id] = false;
        }
      }
      setLikedItems(map);

      // Load pair-specific rejections for the currently selected item
      if (selectedItemIdFromHomepage) {
        try {
          const rejected = await getUserRejectedItems(selectedItemIdFromHomepage);
          setRejectedForSelected(new Set(rejected));
        } catch (e) {
          setRejectedForSelected(new Set());
        }
      } else {
        setRejectedForSelected(new Set());
      }
    };
    refresh();
  }, [userItems, selectedItemIdFromHomepage]);

  // Handle liking an item - now with real backend calls and homepage context
  const handleLikeItem = async (id: string) => {
    if (!currentUserId) {
      navigate('/auth');
      return;
    }

    const currentLikedStatus = likedItems[id] || false;

    try {
      // Optimistically update UI
      setLikedItems(prev => ({
        ...prev,
        [id]: !currentLikedStatus
      }));

      if (currentLikedStatus) {
        // Unlike the item
        const success = await unlikeItem(id);
        if (!success) {
          // Revert on failure
          setLikedItems(prev => ({
            ...prev,
            [id]: currentLikedStatus
          }));
        }
      } else {
        // Get the most current selectedUserItemId from localStorage at the moment of liking
        const currentSelectedItemId = localStorage.getItem('selectedUserItemId');
        console.log('🔍 OtherPersonProfile - Liking item with FRESH context:', { 
          itemId: id, 
          currentSelectedItemId,
          staleSelectedItemIdFromHomepage: selectedItemIdFromHomepage,
          willUseForMatching: currentSelectedItemId || 'NO CONTEXT - will use all items'
        });
        const result = await likeItem(id, currentSelectedItemId || undefined);
        if (!result || !result.success) {
          // Revert on failure
          setLikedItems(prev => ({
            ...prev,
            [id]: currentLikedStatus
          }));
        } else {
          // Check for mutual match result and navigate to messages
          if ('isMatch' in result && result.isMatch && 'matchData' in result && result.matchData) {
            // Keep single match toast handled in authService; just navigate
            // Navigate to messages after a delay
            setTimeout(() => {
              navigate('/messages', {
                state: {
                  newMatch: true,
                  matchData: result.matchData,
                },
              });
            }, 2000);
          } else {
            toast.success("Item liked");
          }
        }
      }
    } catch (error) {
      console.error('Error liking/unliking item:', error);
      // Revert optimistic update
      setLikedItems(prev => ({
        ...prev,
        [id]: currentLikedStatus
      }));
    }
  };

  // Reject an item only for the currently selected item (pair-specific)
  const handleRejectItemForSelected = async (id: string) => {
    if (!currentUserId) {
      navigate('/auth');
      return;
    }
    const currentSelectedItemId = localStorage.getItem('selectedUserItemId');
    if (!currentSelectedItemId) {
      toast.error('Select one of your items first to reject for that item');
      return;
    }
    try {
      const success = await rejectItem(id, currentSelectedItemId);
      if (success) {
        setRejectedForSelected(prev => {
          const next = new Set(prev);
          next.add(id);
          return next;
        });
        toast.success('Item removed from this item’s feed');
      } else {
        toast.error('Failed to reject item');
      }
    } catch (error) {
      console.error('Error rejecting item:', error);
      toast.error('Failed to reject item');
    }
  };
  // Update items with liked status
  const itemsWithLikedStatus = itemsAsMatchItems.map(item => ({
    ...item,
    liked: likedItems[item.id] || false
  }));

  // Restore modal state from sessionStorage (for back navigation from item page)
  useEffect(() => {
    const savedModalState = sessionStorage.getItem('returnToModal');
    if (savedModalState && itemsWithLikedStatus.length > 0) {
      try {
        const { itemId, returnUrl } = JSON.parse(savedModalState);
        
        // Only restore if we're on the other-person-profile page
        if (returnUrl.startsWith('/other-person-profile') || returnUrl.startsWith('/u/')) {
          const item = itemsWithLikedStatus.find(i => i.id === itemId);
          if (item) {
            setPopupItem(item);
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
  }, [itemsWithLikedStatus]);

  // Hide items rejected for the currently selected item only
  const visibleItems = itemsWithLikedStatus.filter(item => !rejectedForSelected.has(item.id));

  // Keep track of the index of the current popup item among this profile's items
  useEffect(() => {
    if (!popupItem) return;
    const idx = itemsWithLikedStatus.findIndex(i => i.id === popupItem.id);
    if (idx >= 0) setCurrentPopupIndex(idx);
  }, [popupItem?.id, itemsWithLikedStatus]);

  // Handlers for navigating between this user's items in the modal
  const handleNavigatePrev = () => {
    if (currentPopupIndex > 0) {
      setPopupItem(itemsWithLikedStatus[currentPopupIndex - 1] ?? null);
    }
  };

  const handleNavigateNext = () => {
    if (currentPopupIndex < itemsWithLikedStatus.length - 1) {
      setPopupItem(itemsWithLikedStatus[currentPopupIndex + 1] ?? null);
    }
  };

  // Handle reporting an item from the popup
  const handleReport = (id: string) => {
    const item = itemsWithLikedStatus.find(i => i.id === id) || popupItem;
    setReportModal({ id, name: item?.name || 'Item' });
  };
  if (isLoading) {
    return (
      <ProfileLayout>
        <div className="bg-card rounded-lg shadow-xs overflow-hidden">
          <div className="p-6 animate-pulse">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-16 w-16 bg-gray-200 rounded-full"></div>
              <div className="space-y-2">
                <div className="h-6 bg-gray-200 rounded w-32"></div>
                <div className="h-4 bg-gray-200 rounded w-24"></div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-4 bg-gray-200 rounded w-full"></div>
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            </div>
          </div>
        </div>
      </ProfileLayout>
    );
  }

  return (
    <ProfileLayout>
      <div>
        {/* Profile Header with Follow button */}
        <div className="relative">
          <ProfileHeader 
            profile={profileData} 
            followerCount={profileData.friendCount}
            followingCount={profileData.followingCount}
            onFollowersClick={() => setFollowKind('followers')}
            onFollowingClick={() => setFollowKind('following')}
            itemCount={userItems.length}
            onReviewsClick={() => setReviewsOpen(true)}
            userId={userId || undefined}
            isOwnProfile={false}
            menuItems={[
              { 
                label: 'Copy Profile Link', 
                onClick: async () => {
                  try {
                    const profileUrl = profileShareUrl(userId);
                    await navigator.clipboard.writeText(profileUrl);
                    toast.success('Profile link copied to clipboard!');
                  } catch (error) {
                    toast.error('Failed to copy profile link');
                  }
                }
              },
              { 
                label: isUserBlocked ? 'Unblock User' : 'Block User', 
                onClick: () => setShowBlockDialog(true),
                variant: 'destructive' as const
              },
              { 
                label: 'Report User', 
                onClick: () => setShowReportModal(true),
                variant: 'destructive' as const
              }
            ]}
          />
          
          {/* Action buttons positioned differently for mobile vs desktop */}
          {isMobile ? (
            /* Mobile: Center positioned as before */
            <div className={`absolute right-4 flex flex-col items-end gap-2 ${isUserBlocked ? 'top-0' : 'top-9'}`}>
              {/* Blocked status indicator */}
              {isUserBlocked && (
                <div className="bg-red-100 border border-red-300 text-red-700 px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2">
                  <UserX className="w-4 h-4" />
                  You blocked this user
                </div>
              )}
              
              {/* 3-dot menu and Follow button together */}
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9">
                      <MoreVertical className="h-5 w-5 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="bg-background border shadow-md z-50">
                    <DropdownMenuItem onClick={async () => {
                      try {
                        const profileUrl = profileShareUrl(userId);
                        await navigator.clipboard.writeText(profileUrl);
                        toast.success('Profile link copied to clipboard!');
                      } catch (error) {
                        toast.error('Failed to copy profile link');
                      }
                    }}>
                      Copy Profile Link
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => setShowBlockDialog(true)}
                      className="text-destructive focus:text-destructive"
                    >
                      {isUserBlocked ? 'Unblock User' : 'Block User'}
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => setShowReportModal(true)}
                      className="text-destructive focus:text-destructive"
                    >
                      Report User
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <FollowButton
                  userId={userId || "profile1"}
                  onChange={handleFollowChange}
                />
              </div>
            </div>
          ) : (
            /* Desktop/Tablet: Portal to profile header */
            typeof document !== 'undefined' && document.getElementById('profile-action-buttons') &&
            createPortal(
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9">
                      <MoreVertical className="h-5 w-5 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-background border shadow-md z-50">
                    <DropdownMenuItem onClick={async () => {
                      try {
                        const profileUrl = profileShareUrl(userId);
                        await navigator.clipboard.writeText(profileUrl);
                        toast.success('Profile link copied to clipboard!');
                      } catch (error) {
                        toast.error('Failed to copy profile link');
                      }
                    }}>
                      Copy Profile Link
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => setShowBlockDialog(true)}
                      className="text-destructive focus:text-destructive"
                    >
                      {isUserBlocked ? 'Unblock User' : 'Block User'}
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => setShowReportModal(true)}
                      className="text-destructive focus:text-destructive"
                    >
                      Report User
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <FollowButton
                  userId={userId || "profile1"}
                  onChange={handleFollowChange}
                />
              </div>,
              document.getElementById('profile-action-buttons')!
            )
          )}
        </div>

        {/* Tabs with sticky header */}
        <div className="bg-card">
          {/* Fixed tabs row replaces the in-page row once it reaches the site header. */}
          <div ref={sentinelRef} className="h-px w-full" aria-hidden />
          <div
            className={`relative sticky ${embedded ? 'top-0' : 'top-16'} z-[9998] isolate bg-background [overflow-anchor:none] ${tabsStuck ? 'shadow-[0_4px_12px_-8px_color-mix(in_srgb,var(--foreground)_35%,transparent)]' : ''}`}
          >
            <div className="relative">
              <Tabs 
                value={activeTab} 
                onValueChange={setActiveTab}
                className="w-full"
              >
                <TabsList className="relative w-full flex rounded-none h-12 p-0 bg-card border-t border-b justify-start">
                  <TabsTrigger
                    value="available"
                    className="flex-1 md:flex-none md:min-w-[180px] h-full -mb-px border-b-[3px] border-transparent text-muted-foreground font-medium data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:font-bold rounded-none shadow-none data-[state=active]:shadow-none"
                  >
                    Items
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              {tabsStuck && !summaryOpen && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSummaryOpen(true)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-40 h-7 w-7 rounded-full p-0"
                  aria-label="Show profile summary"
                  aria-expanded={summaryOpen}
                >
                  {summaryAvatar ? (
                    <img src={summaryAvatar} alt={profileData.name} className="w-7 h-7 rounded-full object-cover" />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-medium text-foreground">
                      {(profileData.name || 'P').charAt(0).toUpperCase()}
                    </span>
                  )}
                </Button>
              )}
            </div>
            {/* Compact profile header sliding down from the sticky bar */}
            <div
              ref={overlayRef}
              className={`absolute left-0 right-0 top-0 z-50 bg-background shadow-lg transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none ${summaryOpen ? 'translate-y-0 opacity-100 pointer-events-auto' : '-translate-y-full opacity-0 pointer-events-none'}`}
              aria-hidden={!summaryOpen || undefined}
            >
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSummaryOpen(false)}
                className="absolute right-4 top-6 -translate-y-1/2 z-10 h-7 w-7 rounded-full bg-muted p-0"
                aria-label="Close profile summary"
              >
                <ChevronUp className="h-4 w-4 rotate-180" />
              </Button>
              <div className="px-6 py-6">
                <div className="flex items-center justify-between gap-4">
                  {summaryAvatar ? (
                    <img src={summaryAvatar} alt={profileData.name} className="w-16 h-16 rounded-full object-cover profile-icon-border" />
                  ) : (
                    <span className="w-16 h-16 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold profile-icon-border">
                      {(profileData.name || 'P').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="ml-auto flex items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-9 w-9">
                          <MoreVertical className="h-5 w-5 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-background border shadow-md z-[10000]">
                        <DropdownMenuItem onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(profileShareUrl(userId));
                            toast.success('Profile link copied to clipboard!');
                          } catch (error) {
                            toast.error('Failed to copy profile link');
                          }
                        }}>
                          Copy Profile Link
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setShowBlockDialog(true)} className="text-destructive focus:text-destructive">
                          {isUserBlocked ? 'Unblock User' : 'Block User'}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setShowReportModal(true)} className="text-destructive focus:text-destructive">
                          Report User
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <FollowButton
                  userId={userId || "profile1"}
                  onChange={handleFollowChange}
                />
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2 min-w-0">
                  <p className="font-bold text-2xl truncate">{profileData.name}</p>
                  <button type="button" onClick={() => setReviewsOpen(true)} aria-label="See reviews" className="flex shrink-0 items-center gap-2 hover:opacity-70">
                    <Star className="h-5 w-5 shrink-0 fill-rating text-rating" />
                    <span className="shrink-0 text-base text-muted-foreground">{profileData.rating === 0 ? '0.0' : profileData.rating} ({profileData.reviewCount})</span>
                  </button>
                </div>

                <div className="mt-4 flex items-center gap-6 text-base text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-5 w-5" />
                    {profileData.memberSince}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Repeat className="h-5 w-5" />
                    {profileData.tradesCompleted ?? 0} trade{profileData.tradesCompleted === 1 ? '' : 's'}
                  </span>
                </div>

                <p className="mt-5 text-base leading-relaxed text-foreground">
                  {profileData.description || 'No bio available'}
                </p>
              </div>
            </div>
          </div>
          {/* Items in a trade with the viewer are hidden from the list; say so instead of showing an unexplained gap. */}
          {activeTab === 'available' && inTradeWithViewer > 0 && (
            <p data-testid="in-trade-note" className="px-6 pt-6 text-sm text-muted-foreground">
              {inTradeWithViewer === 1 ? '1 item is' : `${inTradeWithViewer} items are`} in a trade with you and not shown here.{' '}
              <Link to="/messages" className="font-medium text-primary hover:underline">Go to chat</Link>
            </p>
          )}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <OtherProfileTabContent 
              activeTab={activeTab}
              items={visibleItems}
              reviews={userReviews}
              setPopupItem={handleSetPopupItem}
              onLikeItem={handleLikeItem}
              onRejectItem={handleRejectItemForSelected}
              isFriend={isFriend}
              profileUserId={userId || undefined}
            />
          </Tabs>
        </div>
      </div>

      {/* Item Details Popup - using ExploreItemModal for consistency */}
      {popupItem && (
        <ExploreItemModal 
          open={!!popupItem}
          aboveReportPanel={embedded}
          item={{
            id: popupItem.id,
            name: popupItem.name,
            image: popupItem.image,
            category: popupItem.category,
            condition: popupItem.condition,
            description: popupItem.description,
            priceRangeMin: popupItem.priceRangeMin,
            priceRangeMax: popupItem.priceRangeMax,
            user_id: userId || undefined
          }}
          onClose={handlePopupClose}
          onNavigatePrev={handleNavigatePrev}
          onNavigateNext={handleNavigateNext}
          currentIndex={currentPopupIndex}
          totalItems={itemsWithLikedStatus.length}
          liked={likedItems[popupItem.id] || false}
          onLike={() => handleLikeItem(popupItem.id)}
          matchedItemImage={popupMatchData?.image}
          matchedItemId={popupMatchData?.id}
        />
      )}

      {reportModal && (
        <ReportItemModal
          isOpen={true}
          onClose={() => setReportModal(null)}
          itemId={reportModal.id}
          itemName={reportModal.name}
        />
      )}

      {/* Report Modal triggered from 3-dots menu */}
      <ReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        reportedUserId={userId || ""}
        reportedUsername={profileData.name}
      />

      {/* Block Dialog triggered from 3-dots menu */}
      {userId && <FollowSheet userId={userId} kind={followKind} onClose={() => setFollowKind(null)} />}
      <ReviewsSheet open={reviewsOpen} onClose={() => setReviewsOpen(false)} reviews={userReviews} />
      <AlertDialog open={showBlockDialog} onOpenChange={setShowBlockDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isUserBlocked ? `Unblock ${profileData.name}?` : `Block ${profileData.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isUserBlocked ? (
                <>
                  This user will be able to:
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>Follow you again</li>
                    <li>See your items and profile</li>
                    <li>Contact you through the app</li>
                  </ul>
                </>
              ) : (
                <>
                  This user will no longer be able to:
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>Follow you</li>
                    <li>See your items or profile</li>
                    <li>Contact you through the app</li>
                  </ul>
                  <div className="mt-3 text-sm text-muted-foreground">
                    You can unblock them later from your settings.
                  </div>
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={async () => {
                try {
                  const { data: { user: currentUser } } = await supabase.auth.getUser();
                  if (!currentUser) {
                    toast.error('You must be logged in');
                    return;
                  }
                  if (!userId) return;

                  if (isUserBlocked) {
                    // Unblock
                    const { error } = await supabase
                      .from('blocked_users')
                      .delete()
                      .eq('blocker_id', currentUser.id)
                      .eq('blocked_id', userId);
                    if (error) throw error;
                    setIsUserBlocked(false);
                    toast.success(`${profileData.name} has been unblocked`);
                  } else {
                    // Block
                    const { error } = await supabase
                      .from('blocked_users')
                      .insert({
                        blocker_id: currentUser.id,
                        blocked_id: userId
                      });
                    if (error) throw error;
                    setIsUserBlocked(true);
                    toast.success(`${profileData.name} has been blocked`);
                  }
                } catch (error) {
                  console.error('Error toggling block status:', error);
                  toast.error('Failed to update block status');
                }
              }}
              className={isUserBlocked ? "bg-green-600 hover:bg-green-700" : "bg-destructive hover:bg-destructive/90"}
            >
              {isUserBlocked ? 'Unblock User' : 'Block User'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ProfileLayout>
  );
};

export default OtherPersonProfile;
