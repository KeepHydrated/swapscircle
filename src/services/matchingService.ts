import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';
import { Item, MatchItem } from '@/types/item';
import { blockingService } from './blockingService';
import { detectAndStoreUserLocation } from './geolocationService';

// Helper function to calculate distance between two coordinates using Haversine formula
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in miles
};

// Helper function to parse location string into coordinates
const parseLocation = (locationString: string | null): { lat: number; lng: number } | null => {
  if (!locationString || typeof locationString !== 'string') return null;
  
  const parts = locationString.split(',');
  if (parts.length !== 2) return null;
  
  const lat = parseFloat(parts[0]!.trim());
  const lng = parseFloat(parts[1]!.trim());
  
  if (isNaN(lat) || isNaN(lng)) return null;
  
  return { lat, lng };
};

export const findMatchingItems = async (selectedItem: Item, currentUserId: string, location: string = 'nationwide', perspectiveUserId?: string): Promise<MatchItem[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  console.log('🔍 MATCHING: Starting with location filter:', location);

  try {
    // Use perspectiveUserId if provided (for viewing other's profiles) or currentUserId (default)
    const effectiveUserId = perspectiveUserId || currentUserId;
    
    // Batch all parallel queries for better performance
    const [
      blockedResult,
      blockersResult,
      mutualMatchesResult,
      likedItemsResult,
      rejectedItemsResult,
      ownerRejectionsResult,
      myItemsResult
    ] = await Promise.all([
      // Get blocked users
      supabase
        .from('blocked_users')
        .select('blocked_id')
        .eq('blocker_id', currentUserId),
      
      // Get users who blocked me
      supabase
        .from('blocked_users')
        .select('blocker_id')
        .eq('blocked_id', currentUserId),
      
      // Get mutual matches for this specific item
      supabase
        .from('mutual_matches')
        .select('user1_item_id, user2_item_id, user1_id, user2_id')
        .or(`user1_item_id.eq.${selectedItem.id},user2_item_id.eq.${selectedItem.id}`),
      
      // Get items liked by current user
      supabase
        .from('liked_items')
        .select('item_id')
        .eq('user_id', currentUserId),
      
      // Get items rejected by current user
      supabase
        .from('rejections')
        .select('item_id')
        .eq('user_id', currentUserId)
        .or(`my_item_id.eq.${selectedItem.id},my_item_id.is.null`),
      
      // Get rejections by item owners
      supabase
        .from('rejections')
        .select('user_id, my_item_id')
        .eq('item_id', selectedItem.id),
      
      // Get current user's items for mutual blocking check
      supabase
        .from('items')
        .select('id')
        .eq('user_id', currentUserId)
    ]);

    console.log('🔍 FILTERING MATCHES: Selected item ID:', selectedItem.id);
    console.log('🔍 FILTERING MATCHES: Mutual matches found:', mutualMatchesResult.data);

    const blockedUsers = blockedResult.data?.map(item => item.blocked_id) || [];
    const usersWhoBlockedMe = blockersResult.data?.map(item => item.blocker_id) || [];
    const allBlockedUserIds = [...blockedUsers, ...usersWhoBlockedMe];

    // Extract matched item IDs to filter out
    const matchedWithSelectedItemIds = new Set<string>();
    if (mutualMatchesResult.data) {
      mutualMatchesResult.data.forEach(match => {
        if (match.user1_item_id === selectedItem.id) {
          matchedWithSelectedItemIds.add(match.user2_item_id);
          console.log('🔍 FILTERING MATCHES: Will exclude item:', match.user2_item_id);
        } else if (match.user2_item_id === selectedItem.id) {
          matchedWithSelectedItemIds.add(match.user1_item_id);
          console.log('🔍 FILTERING MATCHES: Will exclude item:', match.user1_item_id);
        }
      });
    }

    // Handle location filtering and get user profiles in parallel if needed
    let userIdsToFilter: string[] = [];
    let currentUserProfile: any = null;
    let allProfilesWithDistance: Array<{ id: string; location: string; distance: number }> = [];
    
    if (location !== 'nationwide' && location === 'local') {
      const [currentUserResult, allProfilesResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('location')
          .eq('id', currentUserId)
          .single(),
        supabase
          .from('profiles')
          .select('id, location')
          .not('location', 'is', null)
          .not('id', 'eq', currentUserId)
      ]);
      
      if (currentUserResult.error || !currentUserResult.data?.location) {
        console.log('⚠️ No location data for current user, detecting via IP...');
        // Auto-detect location using IP address
        const locationDetected = await detectAndStoreUserLocation(currentUserId, false);
        if (!locationDetected) {
          console.log('⚠️ Failed to detect location, returning test matches only');
          return [];
        }
        // Retry fetching profile after detection
        const { data: retryProfile, error: retryError } = await supabase
          .from('profiles')
          .select('location')
          .eq('id', currentUserId)
          .single();
        if (retryError || !retryProfile?.location) {
          return [];
        }
        currentUserProfile = retryProfile;
      } else {
        currentUserProfile = currentUserResult.data;
      }
      
      const currentUserCoords = parseLocation(currentUserProfile.location);
      if (!currentUserCoords) {
        console.log('⚠️ Failed to parse location coordinates, returning test matches only');
        return [];
      }
      
      if (allProfilesResult.error || !allProfilesResult.data?.length) {
        console.log('⚠️ No other users with location data, returning test matches only');
        return [];
      }
      
      console.log('✅ Found profiles with location:', allProfilesResult.data.length);
      
      // Calculate distances for all profiles
      allProfilesWithDistance = allProfilesResult.data
        .map(profile => {
          const profileCoords = parseLocation(profile.location);
          if (!profileCoords) return null;
          
          const distance = calculateDistance(
            currentUserCoords.lat, currentUserCoords.lng,
            profileCoords.lat, profileCoords.lng
          );
          
          return { id: profile.id, location: profile.location, distance };
        })
        .filter((p): p is { id: string; location: string; distance: number } => p !== null);
      
      // For "local", include all users sorted by distance
      allProfilesWithDistance.sort((a, b) => a.distance - b.distance);
      userIdsToFilter = allProfilesWithDistance.map(p => p.id);
      
      if (userIdsToFilter.length === 0) {
        console.log('⚠️ No users within range, returning test matches only');
        return [];
      }
      
      console.log('✅ Found users within range:', userIdsToFilter.length);
    }

    // Build items query with all filters
    let itemsQuery = supabase
      .from('items')
      .select('*')
      .not('user_id', 'eq', currentUserId)
      .eq('is_available', true)
      .eq('is_hidden', false)
      .eq('status', 'published');
    
    // Apply all filters in the query
    if (allBlockedUserIds.length > 0) {
      itemsQuery = itemsQuery.not('user_id', 'in', `(${allBlockedUserIds.join(',')})`);
    }
    
    if (userIdsToFilter.length > 0) {
      itemsQuery = itemsQuery.in('user_id', userIdsToFilter);
    }

    const { data: allItems, error: itemsError } = await itemsQuery;

    if (itemsError) {
      console.error('Error fetching items:', itemsError);
      return [];
    }

    if (!allItems || allItems.length === 0) {
      console.log('🔍 NO ITEMS FOUND in initial query');
      return [];
    }
    
    console.log('🔍 INITIAL ITEMS FOUND:', allItems.length, 'items before filtering');
    console.log('🔍 SAMPLE ITEMS:', JSON.stringify(allItems.slice(0, 3).map(i => ({ name: i.name, user_id: i.user_id, category: i.category })), null, 2));
    
    // Use data from parallel queries
    const myItemIds = myItemsResult.data?.map(item => item.id) || [];
    
    // Get users who have rejected any of my items (mutual blocking)
    const usersWhoRejectedMyItemsResult = myItemIds.length > 0 
      ? await supabase
          .from('rejections')
          .select('user_id')
          .in('item_id', myItemIds)
      : { data: [], error: null };

    if (usersWhoRejectedMyItemsResult.error) {
      console.error('Error fetching mutual blocks:', usersWhoRejectedMyItemsResult.error);
    }

    // Process all the data from parallel queries
    const mutualBlockedUserIds = new Set(usersWhoRejectedMyItemsResult.data?.map(r => r.user_id) || []);
    const likedItemIds = new Set(likedItemsResult.data?.map(item => item.item_id) || []);
    const rejectedItemIds = new Set(rejectedItemsResult.data?.map(item => item.item_id) || []);
    
    // Create a map of rejections: user_id -> Set of item_ids they rejected us for
    const rejectedByOwnerMap = new Map<string, Set<string>>();
    ownerRejectionsResult.data?.forEach(rejection => {
      if (!rejectedByOwnerMap.has(rejection.user_id)) {
        rejectedByOwnerMap.set(rejection.user_id, new Set());
      }
      if (rejection.my_item_id) {
        rejectedByOwnerMap.get(rejection.user_id)!.add(rejection.my_item_id);
      } else {
        // Global rejection - mark with special key
        rejectedByOwnerMap.get(rejection.user_id)!.add('__GLOBAL__');
      }
    });


    // Filter out items that:
    // 1. Current user has rejected for this specific item
    // 2. Item owners who have rejected the current user's selected item for their specific items
    // 3. Items where bidirectional blocking exists
    // 4. Items that have specifically matched with the selected item
    const availableItems = allItems.filter(item => {
      // 1. Items rejected by the current user for this specific item or globally
      const isRejectedByCurrentUser = rejectedItemIds.has(item.id);
      
      // 2. Item owners who have rejected the current user's selected item for this specific item or globally
      const ownerRejections = rejectedByOwnerMap.get(item.user_id);
      const ownerRejectedCurrentItem = ownerRejections && 
        (ownerRejections.has(selectedItem.id) || ownerRejections.has('__GLOBAL__'));
      
      // 3. Don't show user's own items
      const isMyOwnItem = item.user_id === currentUserId;
      
      // 4. Don't show items from the same user as selected item (but this should be rare)
      const isSameUser = item.user_id === selectedItem.user_id;

      // 5. Don't show items if there's bidirectional blocking
      const isBlockedUser = allBlockedUserIds.includes(item.user_id);

      // 6. Don't show items that have specifically matched with the selected item
      const hasMatchedWithSelectedItem = matchedWithSelectedItemIds.has(item.id);

      // 7. Don't show items from users who have rejected ANY of my items (mutual blocking)
      const isMutuallyBlocked = mutualBlockedUserIds.has(item.user_id);

      // Enhanced safety check with multiple comparison methods
      const isSameUserAsSelected = item.user_id === selectedItem.user_id || 
                        (item.user_id && selectedItem.user_id && item.user_id.toString().trim() === selectedItem.user_id.toString().trim());

      if (item.name === 'Trek Mountain Bike' || item.name === 'Camping Tent - 4 Person') {
        console.log('🔍 FILTERING SPORTS ITEM:', item.name, JSON.stringify({
          isRejectedByCurrentUser,
          ownerRejectedCurrentItem,
          isMyOwnItem,
          isSameUser,
          isBlockedUser,
          hasMatchedWithSelectedItem,
          isMutuallyBlocked,
          isSameUserAsSelected,
          willBeFiltered: isRejectedByCurrentUser || ownerRejectedCurrentItem || isMyOwnItem || isSameUserAsSelected || isBlockedUser || hasMatchedWithSelectedItem || isMutuallyBlocked
        }, null, 2));
      }

      return !isRejectedByCurrentUser && !ownerRejectedCurrentItem && !isMyOwnItem && !isSameUserAsSelected && !isBlockedUser && !hasMatchedWithSelectedItem && !isMutuallyBlocked;
    });
    
    console.log('🔍 AVAILABLE ITEMS AFTER FILTERING:', availableItems.length, 'items');
    console.log('🔍 AVAILABLE ITEMS:', JSON.stringify(availableItems.slice(0, 5).map(i => ({ name: i.name, category: i.category })), null, 2));
    
    

    const matches: Array<MatchItem & { matchScore: number; created_at?: string | null }> = [];

    // Get unique user IDs to fetch profiles in batch
    const userIds = [...new Set(availableItems.map(item => item.user_id))];
    
    // Fetch all user profiles in one query
    const { data: userProfiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, name, username, avatar_url')
      .in('id', userIds);


    if (profilesError) {
      console.error('Error fetching user profiles:', profilesError);
    }

    // Create a map for quick profile lookup
    const profileMap = new Map();
    if (userProfiles) {
      userProfiles.forEach(profile => {
        profileMap.set(profile.id, profile);
      });
    }

    // Helper functions for price range matching within scope
    const parsePriceRange = (range: string): { min: number; max: number } | null => {
      if (!range) return null;
      const trimmed = range.trim();
      if (/^\d+\+$/.test(trimmed)) {
        const min = parseFloat(trimmed.replace('+', ''));
        if (isNaN(min)) return null;
        return { min, max: Number.POSITIVE_INFINITY };
      }
      const parts = trimmed.split('-');
      if (parts.length === 2) {
        const min = parseFloat(parts[0]!);
        const max = parseFloat(parts[1]!);
        if (isNaN(min) || isNaN(max)) return null;
        return { min, max };
      }
      return null;
    };

    const priceOverlapsAny = (
      itemMin?: number | null,
      itemMax?: number | null,
      desiredRanges?: string[] | null
    ): { gatePass: boolean; matched: boolean } => {
      // If no desired ranges selected, treat as no restriction (gatePass) and no score contribution (matched=false)
      if (!desiredRanges || desiredRanges.length === 0) return { gatePass: true, matched: false };
      if (itemMin === undefined || itemMin === null) return { gatePass: false, matched: false };
      const min = Number(itemMin);
      const max = Number(itemMax ?? itemMin);
      let matched = false;
      for (const r of desiredRanges) {
        const pr = parsePriceRange(r);
        if (!pr) continue;
        // overlap if ranges intersect
        if (max >= pr.min && min <= pr.max) {
          matched = true;
          break;
        }
      }
      return { gatePass: matched, matched };
    };

    console.log('🔍 MATCHING: Processing', availableItems.length, 'available items for selected item:', selectedItem.name);
    
    for (const otherItem of availableItems) {
      let matchScore = 0;

      console.log('🔍 MATCHING ITEM:', {
        itemName: otherItem.name,
        itemCategory: otherItem.category,
        itemCondition: otherItem.condition,
        itemLookingFor: otherItem.looking_for_categories,
        selectedItemCategory: selectedItem.category,
        selectedItemLookingFor: selectedItem.looking_for_categories,
        selectedItemConditions: selectedItem.looking_for_conditions
      });

      // Build per-criterion gates (bi-directional). Each side must satisfy all criteria that the other specified.
      // A = selectedItem (current user), B = otherItem (owner)

      // Category gates
      const aRequiresCategory = Array.isArray(selectedItem.looking_for_categories) && selectedItem.looking_for_categories.length > 0;
      const bSatisfiesACategory = !!(otherItem.category && aRequiresCategory && selectedItem.looking_for_categories!.includes(otherItem.category));
      const aCategoryGate = !aRequiresCategory || bSatisfiesACategory;

      const bRequiresCategory = Array.isArray(otherItem.looking_for_categories) && otherItem.looking_for_categories.length > 0;
      const aSatisfiesBCategory = !!(selectedItem.category && bRequiresCategory && otherItem.looking_for_categories!.includes(selectedItem.category));
      const bCategoryGate = !bRequiresCategory || aSatisfiesBCategory;

      if (bSatisfiesACategory) matchScore += 3;
      if (aSatisfiesBCategory) matchScore += 5;

      // Condition gates
      const aRequiresCondition = Array.isArray(selectedItem.looking_for_conditions) && selectedItem.looking_for_conditions.length > 0;
      const bSatisfiesACondition = !!(otherItem.condition && aRequiresCondition && selectedItem.looking_for_conditions!.includes(otherItem.condition));
      const aConditionGate = !aRequiresCondition || bSatisfiesACondition;

      const bRequiresCondition = Array.isArray(otherItem.looking_for_conditions) && otherItem.looking_for_conditions.length > 0;
      const aSatisfiesBCondition = !!(selectedItem.condition && bRequiresCondition && otherItem.looking_for_conditions!.includes(selectedItem.condition));
      const bConditionGate = !bRequiresCondition || aSatisfiesBCondition;

      if (bSatisfiesACondition) matchScore += 2;
      if (aSatisfiesBCondition) matchScore += 3;

      // Description/keyword gates
      const tokenize = (s?: string | null) => (s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2);

      const aKeywords = tokenize(selectedItem.looking_for_description);
      const aRequiresKeywords = aKeywords.length > 0;
      const bText = `${(otherItem.name || '').toLowerCase()} ${
        (otherItem.description || '').toLowerCase()
      }`;
      const bSatisfiesADescription = aRequiresKeywords && aKeywords.some(k => bText.includes(k));
      const aDescriptionGate = !aRequiresKeywords || bSatisfiesADescription;

      const bKeywords = tokenize(otherItem.looking_for_description);
      const bRequiresKeywords = bKeywords.length > 0;
      const aText = `${(selectedItem.name || '').toLowerCase()} ${
        (selectedItem.description || '').toLowerCase()
      }`;
      const aSatisfiesBDescription = bRequiresKeywords && bKeywords.some(k => aText.includes(k));
      const bDescriptionGate = !bRequiresKeywords || aSatisfiesBDescription;

      if (bSatisfiesADescription) matchScore += 1;
      if (aSatisfiesBDescription) matchScore += 2;

      // Price range gates (using helper)
      const priceCheckA = priceOverlapsAny(
        otherItem.price_range_min,
        otherItem.price_range_max,
        selectedItem.looking_for_price_ranges
      );
      const aPriceGate = priceCheckA.gatePass; // true if no ranges specified OR overlap exists
      if (priceCheckA.matched) matchScore += 3;

      const priceCheckB = priceOverlapsAny(
        selectedItem.priceRangeMin,
        selectedItem.priceRangeMax,
        otherItem.looking_for_price_ranges
      );
      const bPriceGate = priceCheckB.gatePass;
      if (priceCheckB.matched) matchScore += 4;

      // Final decision: both sides must pass ALL gates they require
      const currentUserAllGates = aCategoryGate && aConditionGate && aDescriptionGate && aPriceGate;
      const otherUserAllGates = bCategoryGate && bConditionGate && bDescriptionGate && bPriceGate;
      const isMatch = currentUserAllGates && otherUserAllGates;

      console.log('🔍 GATE CHECK:', {
        itemName: otherItem.name,
        aCategoryGate,
        aConditionGate,
        aDescriptionGate,
        aPriceGate,
        bCategoryGate,
        bConditionGate,
        bDescriptionGate,
        bPriceGate,
        currentUserAllGates,
        otherUserAllGates,
        isMatch
      });

      if (isMatch) {
        // Bonus for mutual confirmed match
        matchScore += 10;

        const userProfile = profileMap.get(otherItem.user_id);
        matches.push({
          id: otherItem.id,
          name: otherItem.name,
          image: otherItem.image_url || (otherItem.image_urls && otherItem.image_urls.length > 0 ? otherItem.image_urls[0]! : "https://images.unsplash.com/photo-1544947950-fa07a98d237f"),
          image_urls: otherItem.image_urls || [],
          category: otherItem.category ?? undefined,
          condition: otherItem.condition ?? undefined,
          description: otherItem.description ?? undefined,
          tags: otherItem.tags ?? undefined,
          priceRangeMin: otherItem.price_range_min ?? undefined,
          priceRangeMax: otherItem.price_range_max ?? undefined,
          liked: false,
          user_id: otherItem.user_id,
          userProfile: userProfile ? {
            name: userProfile.name,
            username: userProfile.username,
            avatar_url: userProfile.avatar_url
          } : undefined,
          matchScore,
          created_at: otherItem.created_at
        });
      }
    }

    // Sort by distance if "local" mode, otherwise by date created then match score
    if (location === 'local' && allProfilesWithDistance.length > 0) {
      const distanceMap = new Map<string | undefined, number>(allProfilesWithDistance.map(p => [p.id, p.distance]));
      matches.sort((a, b) => {
        const distA = distanceMap.get(a.user_id) ?? Infinity;
        const distB = distanceMap.get(b.user_id) ?? Infinity;
        if (distA !== distB) return distA - distB;
        return (b.matchScore || 0) - (a.matchScore || 0);
      });
      
      // Add distance to match display
      matches.forEach(match => {
        const dist = distanceMap.get(match.user_id);
        if (dist !== undefined) {
          match.distance = `${dist.toFixed(1)} miles away`;
        }
      });
    } else {
      matches.sort((a, b) => {
        const dateA = new Date(a.created_at || '').getTime();
        const dateB = new Date(b.created_at || '').getTime();
        if (dateB !== dateA) return dateB - dateA;
        return (b.matchScore || 0) - (a.matchScore || 0);
      });
    }

    // Limit to top 50 matches
    const finalMatches = matches.slice(0, 50);
    
    return finalMatches.map(({ matchScore, created_at, ...item }) => item);

  } catch (error) {
    console.error('Error in findMatchingItems:', error);
    return [];
  }
};