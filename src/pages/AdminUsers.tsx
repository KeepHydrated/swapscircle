import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Search, ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import { format } from 'date-fns';
import { approxLocationLabel, type ApproxLocation } from '@/lib/approx-location';
import { Link } from '@/lib/router-compat';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import OtherPersonProfile from '@/pages/OtherPersonProfile';

interface UserProfile {
  id: string;
  username: string | null;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
  location: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  approx?: ApproxLocation | null;
}

// What the person wrote themselves; else the approximate place of their connection, marked "Near".
const locationOf = (p: UserProfile) => {
  const written = p.location?.trim() || [p.city, p.state, p.country].map((part) => part?.trim()).filter(Boolean).join(', ');
  if (written) return written;
  const near = approxLocationLabel(p.approx);
  return near ? `Near ${near}` : '';
};


const AdminUsers: React.FC = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewUserId, setPreviewUserId] = useState<string | null>(null);

  // Check if user is admin
  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!user) return;

      const { data: userRoles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('is_active', true);

      const hasAdminRole = userRoles?.some(role => role.role === 'admin' || role.role === 'moderator');
      setIsAdmin(!!hasAdminRole);
    };

    checkAdminStatus();
  }, [user]);

  // Fetch all users
  useEffect(() => {
    const fetchUsers = async () => {
      if (!user || !isAdmin) return;

      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, username, name, email, avatar_url, created_at, location, city, state, country')
          .order('created_at', { ascending: false });

        if (error) throw error;

        // Approximate places are extra: the list still loads without them.
        const { data: places } = await supabase.from('member_approx_locations').select('user_id, city, region, country');
        const placeOf = new Map((places ?? []).map((place) => [place.user_id, place]));
        const rows: UserProfile[] = (data || []).map((row) => ({ ...row, approx: placeOf.get(row.id) ?? null }));

        setUsers(rows);
        setFilteredUsers(rows);
      } catch (error) {
        console.error('Error fetching users:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUsers();
  }, [user, isAdmin]);

  // Filter users based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredUsers(users);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = users.filter(u => 
      u.username?.toLowerCase().includes(query) ||
      u.name?.toLowerCase().includes(query) ||
      u.email?.toLowerCase().includes(query)
    );
    setFilteredUsers(filtered);
  }, [searchQuery, users]);

  const handleUserClick = (userId: string) => {
    setPreviewUserId(userId);
  };

  const previewUser =
    filteredUsers.find(u => u.id === previewUserId) ??
    users.find(u => u.id === previewUserId);

  const goToUser = (delta: number) => {
    if (!previewUserId || filteredUsers.length < 2) return;
    const index = filteredUsers.findIndex(u => u.id === previewUserId);
    const nextIndex = index === -1
      ? 0
      : (index + delta + filteredUsers.length) % filteredUsers.length;
    const nextUser = filteredUsers[nextIndex];
    if (!nextUser) return;
    setPreviewUserId(nextUser.id);
  };

  if (!user) {
    return (
      <MainLayout>
        <div className="container mx-auto p-6">
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">Please log in to access this page.</p>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  if (!isAdmin) {
    return (
      <MainLayout>
        <div className="container mx-auto p-6">
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">You do not have permission to access this page.</p>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  return (
    <>
      <div className="w-full">
        <Card className="border-0 shadow-none">
          <CardContent className="pt-0">
            {/* Search */}
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by username, name, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {isLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {searchQuery ? 'No users found matching your search.' : 'No users registered yet.'}
              </div>
            ) : (
              <div>
                {filteredUsers.map((userProfile) => (
                  <div
                    key={userProfile.id}
                    onClick={() => handleUserClick(userProfile.id)}
                    className="flex items-center gap-3 border-b border-border bg-background py-4 last:border-b-0 cursor-pointer hover:bg-muted/50 transition-colors"
                  >
                    <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 p-0 text-primary"
                      aria-label={`Open profile preview: ${userProfile.username || userProfile.name || 'Anonymous User'}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleUserClick(userProfile.id);
                      }}>
                      <ChevronRight className="h-5 w-5" />
                    </Button>
                    <span className="w-24 shrink-0 text-sm text-muted-foreground sm:w-32">
                      {format(new Date(userProfile.created_at), 'MMM d, yyyy')}
                    </span>
                    <div className="flex min-w-0 flex-1 items-center gap-4">
                    <Avatar className="w-12 h-12 shrink-0">
                      <AvatarImage src={userProfile.avatar_url || ''} />
                      <AvatarFallback>
                        {(userProfile.username || userProfile.name || 'U').charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {userProfile.username || userProfile.name || 'Anonymous User'}
                      </div>
                      <div className="text-sm text-muted-foreground truncate">
                        {userProfile.email || 'No email'}
                      </div>
                    </div>
                    </div>
                    {locationOf(userProfile) && (
                      <span data-testid="user-location" className="max-w-[40%] shrink-0 truncate text-right text-sm text-muted-foreground">
                        {locationOf(userProfile)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <Sheet open={!!previewUserId} onOpenChange={(open) => { if (!open) setPreviewUserId(null); }}>
        <SheetContent side="right" overlayClassName="z-[10000]"
          className="z-[10000] flex w-full flex-col overflow-hidden bg-background px-0 pb-0 pt-0 sm:max-w-[560px]"
          closeButton={
            <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
              {previewUserId && (
                <Button asChild variant="ghost" size="icon" className="mr-5 h-8 w-8">
                  <Link to={`/u/${previewUserId}`} aria-label="Open profile page">
                    <ArrowUpRight className="h-5 w-5" />
                  </Link>
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label="Previous user"
                disabled={filteredUsers.length < 2}
                onClick={() => goToUser(-1)}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label="Next user"
                disabled={filteredUsers.length < 2}
                onClick={() => goToUser(1)}
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
          }>
          <SheetTitle className="sr-only">User profile</SheetTitle>
          <SheetDescription className="sr-only">Profile details for the selected user.</SheetDescription>
          <div className="flex shrink-0 items-center gap-2 px-5 py-4 pr-40 sm:px-8 sm:pr-40">
            <p className="text-sm text-muted-foreground">
              {previewUser ? `Joined ${format(new Date(previewUser.created_at), 'MMM d, yyyy')}` : ''}
            </p>
          </div>
          <div key={previewUserId} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {previewUserId && <OtherPersonProfile profileUserId={previewUserId} embedded />}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default AdminUsers;
