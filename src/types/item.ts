
// Common types for items and matches

export interface Item {
  id: string;
  name: string;
  image: string;
  image_url?: string | undefined;
  image_urls?: string[] | undefined;
  isSelected?: boolean | undefined;
  category?: string | undefined;
  condition?: string | undefined;
  description?: string | undefined;
  tags?: string[] | undefined;
  priceRange?: string | undefined;
  user_id?: string | undefined; // Add user_id to base Item type
  status?: 'draft' | 'published' | 'removed' | undefined; // Add status field
  has_been_edited?: boolean | undefined; // Track if item has been edited since duplication
  // New preference fields for "What You're Looking For"
  lookingForCategories?: string[] | undefined;
  lookingForConditions?: string[] | undefined;
  lookingForDescription?: string | undefined;
  lookingForPriceRanges?: string[] | undefined; // Add missing price ranges field
  looking_for_categories?: string[] | undefined; // Database field name
  looking_for_conditions?: string[] | undefined; // Database field name
  looking_for_description?: string | undefined; // Database field name
  looking_for_price_ranges?: string[] | undefined; // Add missing price ranges field (database field name)
  priceRangeMin?: number | undefined;
  priceRangeMax?: number | undefined;
}

export interface MatchItem extends Item {
  liked?: boolean | undefined;
  user_id?: string | undefined; // Add user_id for profile navigation
  myItemImage?: string | undefined; // Add my item thumbnail for match cards
  userProfile?: {
    name: string;
    username?: string | undefined;
    avatar_url?: string | undefined;
  } | undefined;
  distance?: string | undefined; // Add distance field for matches
}

// CompletedTrade is now imported from @/types/trade
