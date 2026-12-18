
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from '@/lib/router-compat';
import MainLayout from '@/components/layout/MainLayout';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { blockingService } from '@/services/blockingService';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useQuery } from '@tanstack/react-query';
import { Repeat, Star } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface ItemData {
  id: string;
  name: string;
  description?: string | null | undefined;
  image_url?: string | null | undefined;
  image_urls?: string[] | null | undefined;
  category?: string | null | undefined;
  condition?: string | null | undefined;
  tags?: string[] | null | undefined;
  price_range_min?: number | null | undefined;
  price_range_max?: number | null | undefined;
  looking_for_description?: string | null | undefined;
  looking_for_categories?: string[] | null | undefined;
  looking_for_conditions?: string[] | null | undefined;
  looking_for_price_ranges?: string[] | null | undefined;
  created_at?: string | null | undefined;
  user_id?: string | undefined;
}

type SampleItem = ItemData & {
  image?: string | undefined;
  priceRangeMin?: number | undefined;
  priceRangeMax?: number | undefined;
  lookingForDescription?: string | undefined;
  lookingForCategories?: string[] | undefined;
  lookingForConditions?: string[] | undefined;
  lookingForPriceRanges?: string[] | undefined;
};

type SampleOwnerProfile = {
  name: string | null;
  username: string | null;
  avatar_url: string | null;
  created_at: string | null;
  rating: number;
  tradesCompleted: number;
};

type ItemDetailsLocationState = {
  sampleItem?: SampleItem | undefined;
  sampleOwnerProfile?: SampleOwnerProfile | undefined;
} | null;

const ItemDetails: React.FC = () => {
  const { itemId } = useParams<{ itemId: string }>();
  const navigate = useNavigate();
  const state = useLocation().state as ItemDetailsLocationState;
  const sampleItem = state?.sampleItem;
  const isSample = !!itemId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(itemId);
  const { supabaseConfigured, user } = useAuth();
  const [item, setItem] = useState<ItemData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'offering' | 'looking'>('offering');

  const { data: ownerInfo, isError: ownerError } = useQuery({
    queryKey: ['item-owner-info', item?.user_id, isSample, itemId],
    enabled: !!item && (isSample || !!item.user_id),
    queryFn: async () => {
      if (isSample && state?.sampleOwnerProfile) return state.sampleOwnerProfile;
      const ownerId = item?.user_id;
      if (!ownerId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ownerId)) return null;
      const [profile, reviews, trades] = await Promise.all([
        supabase.from('public_profiles').select('name, username, avatar_url, created_at').eq('id', ownerId).maybeSingle(),
        supabase.from('reviews').select('rating').eq('reviewee_id', ownerId),
        supabase.from('trade_conversations').select('id', { count: 'exact', head: true }).eq('status', 'completed').or(`requester_id.eq.${ownerId},owner_id.eq.${ownerId}`),
      ]);
      if (profile.error || reviews.error || trades.error) throw profile.error || reviews.error || trades.error;
      if (!profile.data) return null;
      const ratings = reviews.data || [];
      return {
        ...profile.data,
        rating: ratings.length ? ratings.reduce((sum, review) => sum + review.rating, 0) / ratings.length : 0,
        tradesCompleted: trades.count ?? 0,
      };
    },
  });


  useEffect(() => {
    const fetchItem = async () => {
      if (!itemId) {
        setError('No item ID provided');
        setLoading(false);
        return;
      }

      setError(null);
      setLoading(true);
      if (isSample) {
        if (sampleItem?.id === itemId) {
          const photos = sampleItem.image_urls?.length
            ? sampleItem.image_urls
            : [sampleItem.image_url || sampleItem.image].filter((url): url is string => Boolean(url));
          setItem({
            ...sampleItem,
            image_urls: photos,
            price_range_min: sampleItem.price_range_min ?? sampleItem.priceRangeMin,
            price_range_max: sampleItem.price_range_max ?? sampleItem.priceRangeMax,
            looking_for_description: sampleItem.looking_for_description ?? sampleItem.lookingForDescription,
            looking_for_categories: sampleItem.looking_for_categories ?? sampleItem.lookingForCategories,
            looking_for_conditions: sampleItem.looking_for_conditions ?? sampleItem.lookingForConditions,
            looking_for_price_ranges: sampleItem.looking_for_price_ranges ?? sampleItem.lookingForPriceRanges,
          });
        } else {
          setError('Item not found');
        }
        setLoading(false);
        return;
      }

      if (!supabaseConfigured) {
        setError('Database not configured');
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('items')
          .select('*')
          .eq('id', itemId)
          .maybeSingle();

        if (error) {
          console.error('Error fetching item:', error);
          setError('Error loading item');
          toast.error('Error loading item');
        } else if (!data) {
          setError('Item not found');
          toast.error('Item not found');
        } else {
          // Check if the item owner has blocked the current user or vice versa
          if (user && data.user_id !== user.id) {
            const isBlockedByOwner = await blockingService.isCurrentUserBlockedBy(data.user_id);
            const hasBlockedOwner = await blockingService.isUserBlocked(data.user_id);
            
            if (isBlockedByOwner || hasBlockedOwner) {
              setError('Item not accessible');
              toast.error('This item is not accessible');
              return;
            }
          }
          setItem(data);
        }
      } catch (error) {
        console.error('Error fetching item:', error);
        setError('Error loading item');
        toast.error('Error loading item');
      } finally {
        setLoading(false);
      }
    };

    fetchItem();
  }, [itemId, supabaseConfigured, user, isSample, sampleItem]);

  if (loading) {
    return (
      <MainLayout>
        <div className="flex justify-center items-center min-h-[400px]">
          <div className="animate-spin h-10 w-10 border-4 border-primary border-t-transparent rounded-full"></div>
        </div>
      </MainLayout>
    );
  }

  if (error || !item) {
    return (
      <MainLayout>
        <div className="max-w-4xl mx-auto p-6">
          <div className="text-center py-12">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              {error || 'Item not found'}
            </h1>
            <p className="text-gray-600 mb-6">
              The item you're looking for doesn't exist or has been removed.
            </p>
            <Button onClick={() => navigate('/')}>
              Go to Home
            </Button>
          </div>
        </div>
      </MainLayout>
    );
  }

  // Categories for subcategory lookup
  const categories = {
    "Electronics": ["Cameras", "Computers", "Audio Equipment", "TVs", "Gaming Consoles", "Mobile Devices", "Other Electronics"],
    "Home & Garden": ["Power Tools", "Furniture", "Party Supplies", "Kitchen Appliances", "Gardening Equipment", "Home Decor", "Other Home Items"],
    "Sports & Outdoors": ["Camping Gear", "Bikes", "Winter Sports", "Water Sports", "Fitness Equipment", "Team Sports", "Other Sports Gear"],
    "Clothing": ["Formal Wear", "Costumes", "Accessories", "Designer Items", "Special Occasion", "Casual Wear", "Other Clothing"],
    "Business": ["Office Equipment", "Event Spaces", "Projectors", "Conference Equipment", "Office Furniture", "Business Services", "Other Business Items"],
    "Entertainment": ["Musical Instruments", "Party Equipment", "Board Games", "Video Games", "Movies & Music", "Books", "Other Entertainment Items"],
    "Collectibles": ["Trading Cards", "Toys", "Vintage Items", "Memorabilia", "Comics", "Stamps", "Coins", "Vinyl Records", "Antiques", "Other Collectibles"],
    "Books & Media": ["Books", "Movies", "Music", "Magazines", "E-books", "Audiobooks", "Other Media"],
    "Tools & Equipment": ["Power Tools", "Hand Tools", "Construction Equipment", "Workshop Tools", "Measuring Tools", "Safety Equipment", "Other Tools"],
    "Food": ["Beverages", "Snacks", "Specialty Foods", "Baking Supplies", "Condiments", "Health Foods", "International Foods", "Other Food Items"]
  };

  const conditions = ["New", "Like New", "Good", "Fair", "Poor"];
  const priceRanges = ["0-50", "50-100", "100-250", "250-500", "500+"];

  // Get subcategories for looking_for categories
  const getSubcategoriesForCategory = (category: string): string[] => {
    const allSubcats = categories[category as keyof typeof categories] || [];
    return item.tags?.filter(tag => allSubcats.includes(tag)) || [];
  };

  return (
    <MainLayout>
      <div className="container mx-auto px-4 py-6 max-w-7xl">
        {isSample && <Badge variant="secondary" className="mb-4">Sample item</Badge>}
        
        {/* Mobile tab switcher */}
        <div className="md:hidden mb-4 grid grid-cols-2 gap-2 p-1 bg-primary/10 rounded-lg">
          <button
            onClick={() => setActiveTab('offering')}
            className={`text-sm font-medium py-2 px-3 rounded-md transition-colors ${
              activeTab === 'offering' ? 'bg-background shadow-xs' : 'text-muted-foreground'
            }`}
          >
            What They're Offering
          </button>
          <button
            onClick={() => setActiveTab('looking')}
            className={`text-sm font-medium py-2 px-3 rounded-md transition-colors ${
              activeTab === 'looking' ? 'bg-background shadow-xs' : 'text-muted-foreground'
            }`}
          >
            What They're Looking For
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* LEFT COLUMN - What They're Offering */}
          <Card className={`overflow-hidden ${activeTab === 'offering' ? 'block' : 'hidden'} md:block`}>

            <CardHeader className="bg-primary/10 hidden md:flex">


              <CardTitle className="text-lg">What They're Offering</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-8">
              {/* Title */}
              <div>
                <label className="text-sm font-medium mb-2 block">Title</label>
                <div className="p-3 bg-muted rounded-md">
                  {item.name}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="text-sm font-medium mb-2 block">Description</label>
                <div className="p-3 bg-muted rounded-md min-h-[100px]">
                  {item.description}
                </div>
              </div>

              {/* Images */}
              <div>
                <label className="text-sm font-medium mb-2 block">Images</label>
                <div className="grid grid-cols-2 gap-3">
                  {(item.image_urls || [item.image_url]).filter((url): url is string => Boolean(url)).map((url, idx) => (
                    <div key={idx} className="relative aspect-square rounded-md overflow-hidden bg-muted">
                      <img 
                        src={url} 
                        alt={`${item.name} ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="text-sm font-medium mb-2 block">Category</label>
                <div className="p-3 bg-muted rounded-md">
                  {item.category}
                </div>
              </div>

              {/* Subcategory */}
              {item.tags?.[0] && (
                <div>
                  <label className="text-sm font-medium mb-2 block">Subcategory</label>
                  <div className="p-3 bg-muted rounded-md">
                    {item.tags[0]}
                  </div>
                </div>
              )}

              {/* Condition */}
              <div>
                <label className="text-sm font-medium mb-2 block">Condition</label>
                <div className="p-3 bg-muted rounded-md">
                  {item.condition}
                </div>
              </div>

              {/* Price Range */}
              <div>
                <label className="text-sm font-medium mb-2 block">Estimated Value</label>
                <div className="p-3 bg-muted rounded-md">
                  {item.price_range_min != null && item.price_range_max != null
                    ? `$${item.price_range_min}-$${item.price_range_max}`
                    : 'Not specified'}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* RIGHT COLUMN - What They're Looking For */}
          <Card className={`overflow-hidden ${activeTab === 'looking' ? 'block' : 'hidden'} md:block`}>
            <CardHeader className="bg-primary/10 hidden md:flex">
              <CardTitle className="text-lg">What They're Looking For</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-8">
              {/* Description */}
              <div>
                <label className="text-sm font-medium mb-2 block">Description (optional)</label>
                <div className="p-3 bg-muted rounded-md min-h-[100px]">
                  {item.looking_for_description || 'No specific description provided'}
                </div>
              </div>

              {/* Categories & Subcategories */}
              <div>
                <label className="text-sm font-medium mb-2 block">Categories</label>
                <div className="space-y-4">
                  {(item.looking_for_categories || []).map((category) => {
                    const subcats = getSubcategoriesForCategory(category);
                    return (
                      <div key={category} className="border rounded-md p-3 bg-muted/50">
                        <div className="font-medium mb-2">{category}</div>
                        {subcats.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {subcats.map((sub) => (
                              <Badge key={sub} variant="secondary">
                                {sub}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {(!item.looking_for_categories || item.looking_for_categories.length === 0) && (
                    <div className="p-3 bg-muted rounded-md text-muted-foreground">
                      No categories specified
                    </div>
                  )}
                </div>
              </div>

              {/* Conditions */}
              <div>
                <label className="text-sm font-medium mb-2 block">Condition</label>
                <div className="flex flex-wrap gap-2">
                  {(item.looking_for_conditions || []).map((condition) => (
                    <Badge key={condition} variant="outline">
                      {condition}
                    </Badge>
                  ))}
                  {(!item.looking_for_conditions || item.looking_for_conditions.length === 0) && (
                    <div className="p-3 bg-muted rounded-md text-muted-foreground w-full">
                      No conditions specified
                    </div>
                  )}
                </div>
              </div>

              {/* Price Ranges */}
              <div>
                <label className="text-sm font-medium mb-2 block">Price Range</label>
                <div className="flex flex-wrap gap-2">
                  {(item.looking_for_price_ranges || []).map((range) => (
                    <Badge key={range} variant="outline">
                      ${range}
                    </Badge>
                  ))}
                  {(!item.looking_for_price_ranges || item.looking_for_price_ranges.length === 0) && (
                    <div className="p-3 bg-muted rounded-md text-muted-foreground w-full">
                      No price ranges specified
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        {ownerInfo && (
          <section aria-label="Item owner" className="mt-6 flex items-center gap-3 border-t border-border bg-muted/30 p-4 sm:gap-4 sm:p-6">
            <button type="button" aria-label="View item owner's profile" disabled={!item.user_id}
              onClick={() => navigate(item.user_id === user?.id ? '/profile' : `/other-person-profile?userId=${item.user_id}`)}
              className="shrink-0 rounded-full">
              <Avatar className="h-12 w-12 profile-icon-border">
                <AvatarImage src={ownerInfo.avatar_url || ''} alt={ownerInfo.username || ownerInfo.name || 'Item owner'} />
                <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                  {(ownerInfo.name || ownerInfo.username || 'U').substring(0, 1).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <button type="button" disabled={!item.user_id} className="font-semibold text-foreground text-left break-all"
                  onClick={() => navigate(item.user_id === user?.id ? '/profile' : `/other-person-profile?userId=${item.user_id}`)}>
                  {ownerInfo.username || ownerInfo.name || 'Unknown User'}
                </button>
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" aria-hidden="true" />
                  {ownerInfo.rating > 0 ? ownerInfo.rating.toFixed(1) : 'No reviews'}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {ownerInfo.created_at && <span>Since {new Date(ownerInfo.created_at).getFullYear()}</span>}
                <span className="flex items-center gap-1">
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  {ownerInfo.tradesCompleted} trade{ownerInfo.tradesCompleted !== 1 ? 's' : ''} completed
                </span>
              </div>
            </div>
          </section>
        )}
        {ownerError && <p className="mt-6 text-sm text-muted-foreground">Unable to load owner information.</p>}
      </div>
    </MainLayout>
  );
};

export default ItemDetails;
