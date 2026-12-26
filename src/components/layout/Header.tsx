import React, { useState, useEffect } from 'react';
import { Plus, User, MessageCircle, LogIn, AlertTriangle, Search, X } from 'lucide-react';
import { Link, useNavigate, useLocation, useSearchParams } from '@/lib/router-compat';
import { Button } from '@/components/ui/button';
import HeaderLocationSelector from './HeaderLocationSelector';
import NotificationDropdown from './NotificationDropdown';
import MobileProfileSidebar from './MobileProfileSidebar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/context/AuthContext';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { useNotifications } from '@/hooks/useUnreadNotifications';
import { useIsMobile } from '@/hooks/use-mobile';
import { useIsNativeApp } from '@/hooks/useIsNativeApp';

const Header = () => {
  const { user, signOut, supabaseConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { notifications, unreadCount, markAsRead, markDropdownAsViewed, markAllAsRead } = useNotifications();
  const isMobile = useIsMobile();
  const isNativeApp = useIsNativeApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Only one header menu at a time: opening the profile menu closes notifications and the reverse.
  const [openMenu, setOpenMenu] = useState<'notifications' | 'profile' | null>(null);
  const menuToggle = (menu: 'notifications' | 'profile') => (open: boolean) =>
    setOpenMenu((current) => (open ? menu : current === menu ? null : current));
  const [searchQuery, setSearchQuery] = useState('');
  // On phones the search field takes over the whole bar while it is being typed in.
  const [searchFocused, setSearchFocused] = useState(false);
  const searchExpanded = isMobile && searchFocused;

  // The header field shows the term being searched, and empties when leaving the search page.
  const [searchParams] = useSearchParams();
  const onSearchPage = location.pathname.startsWith('/search');
  const activeTerm = onSearchPage ? searchParams.get('q') || '' : '';
  useEffect(() => {
    setSearchQuery(activeTerm);
  }, [activeTerm, onSearchPage]);

  const clearSearch = () => {
    setSearchQuery('');
    if (!onSearchPage || !activeTerm) return;
    const rest = new URLSearchParams(searchParams);
    rest.delete('q');
    const query = rest.toString();
    navigate(query ? `/search?${query}` : '/search');
  };
  const clearButton = searchQuery ? (
    <button
      type="button"
      aria-label="Clear search"
      onMouseDown={(e) => e.preventDefault()}
      onClick={clearSearch}
      className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <X className="h-4 w-4" />
    </button>
  ) : null;

  const handleLogout = async () => {
    await signOut();
  };

  const handleLogin = () => {
    if (!supabaseConfigured) {
      toast.error("Supabase is not configured. Please add environment variables to enable authentication.", {
        duration: 5000,
      });
      return;
    }
    navigate('/auth');
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  // Check if we're on the auth page to avoid showing login button there
  const isAuthPage = location.pathname === '/auth';

  return (
    <>
      <header className="fixed top-0 z-[9999] w-full bg-white border-b border-gray-200 shadow-xs pointer-events-auto overflow-visible transform-gpu will-change-transform">
        <div className="relative flex items-center justify-between h-16 px-4 md:px-6">
          <div className={`items-center space-x-3 ${searchExpanded ? 'hidden' : 'flex'}`}>
            
            <Link to="/" className="flex items-center focus:outline-hidden focus-visible:outline-hidden">
              <h1 className="text-lg md:text-xl font-bold text-trademate-blue">SwapsCircle</h1>
            </Link>
            
            {/* Search bar - desktop only */}
            {!isMobile && (
              <form onSubmit={handleSearch} className="relative ml-6">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search items..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-9 py-2 w-64 border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-border"
                />
                {clearButton}
              </form>
            )}
          </div>

          {/* Search bar - phones */}
          {isMobile && (
            <form onSubmit={(e) => { handleSearch(e); (document.activeElement as HTMLElement | null)?.blur(); }} className={`relative min-w-0 flex-1 ${searchExpanded ? '' : 'mx-2'}`}>
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                type="search"
                enterKeyHint="search"
                aria-label="Search items"
                placeholder={searchExpanded ? 'Search items...' : 'Search'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                className="h-9 w-full min-w-0 rounded-lg border border-border bg-background pl-8 pr-8 text-base text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-border [&::-webkit-search-cancel-button]:hidden"
              />
              {clearButton}
            </form>
          )}

          <div className={`items-center space-x-1 md:space-x-2 ${searchExpanded ? 'hidden' : 'flex'}`}>
            {!supabaseConfigured && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" className="text-amber-500">
                      <AlertTriangle className="h-5 w-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Supabase is not configured. Some features may not work.</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}

            <Button variant="default" size="sm" className="hidden md:flex bg-trademate-blue hover:bg-trademate-blue/90 text-white" asChild>
              <Link to="/matches">
                <span>Matches</span>
              </Link>
            </Button>

            <Button variant="ghost" size="icon" asChild>
              <Link to="/post-item">
                <Plus className="w-5 h-5" />
                <span className="sr-only">Post Item</span>
              </Link>
            </Button>
            
            <Button variant="ghost" size="icon" asChild>
              <Link to="/messages">
                <MessageCircle className="w-5 h-5" />
                <span className="sr-only">Messages</span>
              </Link>
            </Button>
            
            <NotificationDropdown notifications={notifications} unreadCount={unreadCount} onNotificationRead={markAsRead} onDropdownViewed={markDropdownAsViewed} onMarkAllAsRead={markAllAsRead} open={openMenu === 'notifications'} onOpenChange={menuToggle('notifications')} />
            
            {/* Profile avatar - show different UI for logged in vs logged out */}
            {user ? (
              isMobile ? (
                 <Button 
                  variant="ghost" 
                  size="icon" 
                  className="relative h-8 w-8 bg-transparent active:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
                  onClick={() => setMobileMenuOpen(true)}
                >
                  <Avatar className="h-8 w-8 profile-icon-border">
                    {user?.avatar_url ? (
                      <AvatarImage src={user.avatar_url} alt={user.name || 'User'} />
                    ) : null}
                    <AvatarFallback className="bg-muted text-foreground text-sm font-semibold">
                      {user?.name ? getInitials(user.name) : <User className="h-4 w-4" />}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              ) : (
                <DropdownMenu open={openMenu === 'profile'} onOpenChange={menuToggle('profile')}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="relative h-8 w-8 rounded-full">
                      <Avatar className="h-8 w-8 profile-icon-border">
                        {user?.avatar_url ? (
                          <AvatarImage src={user.avatar_url} alt={user.name || 'User'} />
                        ) : null}
                        <AvatarFallback className="bg-muted text-foreground text-sm font-semibold">
                          {user?.name ? getInitials(user.name) : <User className="h-4 w-4" />}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" sideOffset={8} onCloseAutoFocus={(e) => e.preventDefault()} className="w-48 bg-popover border border-border shadow-lg z-[10000]">
                    <DropdownMenuItem asChild>
                      <Link to="/profile" className="flex w-full cursor-pointer items-center">
                        Profile
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/likes" className="flex w-full cursor-pointer items-center">
                        Likes
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/trades" className="flex w-full cursor-pointer items-center">
                        Trades
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/settings" className="flex w-full cursor-pointer items-center">
                        Settings
                      </Link>
                    </DropdownMenuItem>
                    {user.email === 'nadiachibri@gmail.com' && (
                      <DropdownMenuItem asChild>
                        <Link to="/admin" className="flex w-full cursor-pointer items-center">
                          Admin
                        </Link>
                      </DropdownMenuItem>
                    )}
                    {supabaseConfigured && (
                      <>
                        <DropdownMenuSeparator className="bg-border" />
                        <DropdownMenuItem 
                          className="flex cursor-pointer items-center text-destructive focus:text-destructive focus:bg-destructive/10"
                          onClick={handleLogout}
                        >
                          Log Out
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )
            ) : (
              <Button 
                variant="default" 
                size="sm" 
                onClick={handleLogin}
                aria-label="Log In"
                className="bg-trademate-blue hover:bg-trademate-blue/90 text-white w-9 px-0 md:w-auto md:px-3"
              >
                <LogIn className="h-4 w-4 md:mr-1.5" />
                <span className="hidden md:inline">Log In</span>
              </Button>
            )}
          </div>
        </div>
      </header>
      
      {/* Mobile Profile Sidebar */}
      <MobileProfileSidebar 
        open={mobileMenuOpen} 
        onOpenChange={setMobileMenuOpen} 
      />
    </>
  );
};

export default Header;