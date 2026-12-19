import React, { useMemo } from 'react';
import { Star, MapPin, Calendar, Users, Repeat, Link, X, Smartphone, User, MoreVertical, Package } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
interface ProfileHeaderProps {
  profile: {
    name: string;
    description: string;
    rating: number;
    reviewCount: number;
    memberSince: string;
    avatar_url?: string | undefined;
    tradesCompleted?: number | undefined;
    location?: string | undefined;
  };
  itemCount?: number | undefined;
  onReviewsClick?: (() => void) | undefined;
  onFollowersClick?: (() => void) | undefined;
  onFollowingClick?: (() => void) | undefined;
  followerCount?: number | undefined;
  followingCount?: number | undefined;
  userId?: string | undefined; // Add userId prop for shareable profile links
  isOwnProfile?: boolean | undefined; // Add prop to determine if this is the user's own profile
  menuItems?: { label: string; onClick: () => void; variant?: 'default' | 'destructive' }[];
  actions?: React.ReactNode | undefined;
}

const ProfileHeader: React.FC<ProfileHeaderProps> = ({ 
  profile, 
  onReviewsClick, 
  onFollowersClick,
  onFollowingClick,
  followerCount,
  followingCount,
  itemCount,
  userId,
  isOwnProfile = false,
  menuItems = [],
  actions
}) => {
  const isMobile = useIsMobile();
  console.log('[ProfileHeader] Component rendered with profile:', profile);
  console.log('[ProfileHeader] Profile name:', profile?.name);
  // Render stars based on rating
  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 0; i < 5; i++) {
      const isFilled = i < Math.floor(rating);
      const isPartiallyFilled = i === Math.floor(rating) && rating % 1 !== 0;
      
      stars.push(
        <Star
          key={i}
          size={20}
          fill={isFilled || isPartiallyFilled ? "#FFD700" : "none"}
          color={isFilled || isPartiallyFilled ? "#FFD700" : "#D3D3D3"}
          className="inline-block"
        />
      );
    }
    return stars;
  };

  // Only use avatar_url if it exists and is not a placeholder, otherwise show initials
  const avatarSrc = useMemo(() => {
    console.log('[ProfileHeader] avatar_url:', profile.avatar_url);
    // Only use the avatar if it's a real uploaded image (not null/undefined/placeholder)
    return (profile.avatar_url && profile.avatar_url !== "/placeholder.svg") ? profile.avatar_url : undefined;
  }, [profile.avatar_url]);

  const handleCopyProfileLink = async () => {
    try {
      // Always use /other-person-profile?userId=${userId} for shareable links when userId is available
      // This ensures others can view the specific profile when they click the link
      const profileUrl = userId 
        ? `${window.location.origin}/other-person-profile?userId=${userId}`
        : `${window.location.origin}/profile`;
      
      await navigator.clipboard.writeText(profileUrl);
      toast.success('Profile link copied to clipboard!');
    } catch (error) {
      console.error('Failed to copy profile link:', error);
      toast.error('Failed to copy profile link');
    }
  };

  return (
    <div className="bg-white">
      <div className={`flex justify-between items-start p-6 ${!isOwnProfile ? 'pt-6 md:pt-6' : ''}`}>
        <div className="flex flex-col md:flex-row w-full">
          <div className="flex-shrink-0 mr-0 md:mr-6 flex justify-start mb-4 md:mb-0">
            <Avatar className="w-16 h-16 profile-icon-border">
              <AvatarImage 
                src={avatarSrc}
                alt={`${profile.name}'s avatar`}
                className="object-cover"
                loading="eager"
              />
              <AvatarFallback className="bg-primary text-primary-foreground text-xl font-bold w-full h-full flex items-center justify-center">
                {(() => {
                  console.log('[ProfileHeader] Generating initials for name:', profile.name);
                  const initials = profile.name?.split(" ").map(name => name[0]).join("").substring(0, 2).toUpperCase() || "JD";
                  console.log('[ProfileHeader] Generated initials:', initials);
                  return initials;
                })()}
              </AvatarFallback>
            </Avatar>
          </div>
          <div className="flex-grow text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-800">{profile.name}</h1>
                <div className="flex items-center">
                  <Star
                    size={16}
                    fill="#FFD700"
                    color="#FFD700"
                    className="inline-block"
                  />
                  {isMobile ? (
                    <span className="ml-1 text-sm text-gray-600">
                      {profile.rating === 0 ? '0.0' : profile.rating} ({profile.reviewCount})
                    </span>
                  ) : (
                    <span 
                      className="ml-1 text-sm text-gray-600 cursor-pointer"
                      onClick={onReviewsClick}
                    >
                      {profile.rating === 0 ? '0.0' : profile.rating} ({profile.reviewCount})
                    </span>
                  )}
                </div>
                {menuItems.length > 0 && isOwnProfile && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-5 w-5 text-muted-foreground" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="bg-background border shadow-md z-50">
                      {menuItems.map((item, index) => (
                        <DropdownMenuItem
                          key={index}
                          onClick={item.onClick}
                          className={item.variant === 'destructive' ? 'text-destructive focus:text-destructive' : ''}
                        >
                          {item.label}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              {/* Action buttons will be rendered here by parent component */}
              {actions ? <div className="flex shrink-0 items-center gap-2 ml-4">{actions}</div> : <div id="profile-action-buttons" className="hidden md:flex"></div>}
            </div>
            <div className="text-sm text-gray-500 mb-2 mt-2 flex justify-start flex-wrap gap-4">
              {profile.location && profile.location.trim() && (
                (() => {
                  // Check if it's coordinates (contains both comma and periods)
                  const isCoordinates = profile.location.includes(',') && profile.location.includes('.');
                  if (isCoordinates) return null;
                  
                  // Check if location contains letters (city name)
                  const hasLetters = /[a-zA-Z]/.test(profile.location);
                  if (hasLetters) {
                    // For "City, State" format, show both
                    const parts = profile.location.split(',');
                    if (parts.length >= 2) {
                      const city = (parts[0] ?? '').trim();
                      const state = (parts[1] ?? '').trim();
                      return (
                        <div className="flex items-center">
                          <MapPin className="h-4 w-4 mr-1" />
                          <span>{city}, {state}</span>
                        </div>
                      );
                    } else {
                      return (
                        <div className="flex items-center">
                          <MapPin className="h-4 w-4 mr-1" />
                          <span>{profile.location.trim()}</span>
                        </div>
                      );
                    }
                  }
                  
                  // For zipcode-only, map common ones to cities and states
                  const zipcodeToLocation: Record<string, string> = {
                    '78212': 'San Antonio, TX',
                    '10001': 'New York, NY',
                    '90210': 'Beverly Hills, CA',
                    '60601': 'Chicago, IL',
                    '94102': 'San Francisco, CA'
                  };
                  
                  const cityState = zipcodeToLocation[profile.location.trim()];
                  if (cityState) {
                    return (
                      <div className="flex items-center">
                        <MapPin className="h-4 w-4 mr-1" />
                        <span>{cityState}</span>
                      </div>
                    );
                  }
                  
                  return null;
                })()
              )}
              <div className="flex items-center">
                <Calendar className="h-4 w-4 mr-1" />
                <span>{profile.memberSince}</span>
              </div>
              {(profile.tradesCompleted || profile.tradesCompleted === 0) && (
                <div className="flex items-center">
                  <Repeat className="h-4 w-4 mr-1" />
                  <span>{profile.tradesCompleted} trade{profile.tradesCompleted !== 1 ? 's' : ''}</span>
                </div>
              )}
              {(itemCount || itemCount === 0) && (
                <div className="flex items-center">
                  <Package className="h-4 w-4 mr-1" />
                  <span>{itemCount} item{itemCount !== 1 ? 's' : ''}</span>
                </div>
              )}
              {followerCount !== undefined && (
                <Button
                  variant="link"
                  className="p-0 h-auto text-gray-500 hover:text-primary"
                  onClick={onFollowersClick}
                >
                  <Users className="h-4 w-4 mr-1" />
                  <span>{followerCount} follower{followerCount !== 1 ? 's' : ''}</span>
                </Button>
              )}
              {followingCount !== undefined && (
                <Button
                  variant="link"
                  className="p-0 h-auto text-gray-500 hover:text-primary"
                  onClick={onFollowingClick}
                >
                  <span>{followingCount} following</span>
                </Button>
              )}
            </div>
            <p className="mt-4 text-gray-700 leading-relaxed">{profile.description}</p>
            {isOwnProfile && isMobile && (
              <div className="mt-4 flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyProfileLink}
                  className="flex items-center gap-2"
                >
                  <Link className="h-4 w-4" />
                  Copy Profile Link
                </Button>
              </div>
            )}
          </div>
        </div>
        {isOwnProfile && !isMobile && (
          <div className="flex-shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyProfileLink}
              className="flex items-center gap-2"
            >
              <Link className="h-4 w-4" />
              Copy Profile Link
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(ProfileHeader);