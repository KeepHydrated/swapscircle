import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';
import MainLayout from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { AlertCircle, Clock, CheckCircle, X, Flag, Eye, Trash2, ChevronRight, ChevronLeft } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ReportedItemModal } from '@/components/admin/ReportedItemModal';
import ExploreItemModal from '@/components/items/ExploreItemModal';

interface Report {
  isSample?: boolean;
  id: string;
  reporter_id: string;
  reporter_username: string;
  reporter_avatar_url?: string;
  reporter_name?: string;
  type: string;
  message: string;
  displayType?: string; // Parsed report type for display
  displayMessage?: string; // Parsed message for display
  status: 'open' | 'in_progress' | 'resolved';
  created_at: string;
  updated_at: string;
  action_taken: string | null;
  reported_user_id?: string; // For profile reports
  reported_username?: string; // For profile reports
  reported_avatar_url?: string; // For profile reports
  reported_name?: string; // For profile reports
  // Item owner info (for item reports)
  item_owner_id?: string;
  item_owner_username?: string;
  item_owner_avatar_url?: string;
  item_owner_name?: string;
  item_name?: string;
  item_id?: string;
  item_description?: string;
  item_image_url?: string;
  item_image_urls?: string[];
  item_category?: string;
  item_condition?: string;
  item_tags?: string[];
  item_price_min?: number | null;
  item_price_max?: number | null;
}

const sampleReports: Report[] = [
  {
    type: 'spam',
    message: 'This sample profile repeatedly posts the same promotional message in trade chats.',
    item_name: 'Retro Polaroid Camera',
    item_description: 'Fully working Polaroid SX-70 from the early eighties. Comes with a fresh pack of film and the original leather case. Shutter and flash both fire perfectly.',
    item_image_urls: ['https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=800'],
    item_category: 'Electronics',
    item_tags: ['Cameras'],
    item_condition: 'Like New',
    item_price_min: 50,
    item_price_max: 80,
  },
  {
    type: 'fraud',
    message: 'This sample trader asks for payment outside SwapsCircle before agreeing to a swap.',
    item_name: 'Vintage Leather Messenger Bag',
    item_description: 'Hand-stitched full grain leather messenger bag with brass hardware. Fits a 15 inch laptop. Light wear on the corners, strap is solid.',
    item_image_urls: ['https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800'],
    item_category: 'Fashion',
    item_tags: ['Bags'],
    item_condition: 'Good',
    item_price_min: 50,
    item_price_max: 150,
  },
  {
    type: 'harassment',
    message: 'This sample trader keeps sending unwanted messages after being asked to stop.',
    item_name: 'Trek Mountain Bike',
    item_description: 'Trek Marlin 7, size large. New tires and a recently tuned drivetrain. Great trail bike, selling because I upgraded.',
    item_image_urls: ['https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?w=800'],
    item_category: 'Sports',
    item_tags: ['Bikes'],
    item_condition: 'Good',
    item_price_min: 300,
    item_price_max: 500,
  },
  {
    type: 'inappropriate_content',
    message: 'This sample profile contains content that may violate the community guidelines.',
    item_name: 'Vintage Record Player',
    item_description: 'Belt-driven turntable with a new stylus and a wooden plinth. Plays at 33 and 45 rpm and includes a built-in preamp.',
    item_image_urls: ['https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800'],
    item_category: 'Electronics',
    item_tags: ['Audio'],
    item_condition: 'Fair',
    item_price_min: 100,
    item_price_max: 250,
  },
].map((example, index) => ({
  ...example,
  id: `sample-report-${index + 1}`,
  isSample: true,
  reporter_id: 'sample-user-1',
  reporter_username: 'Sample reporter',
  reported_user_id: 'sample-user-2',
  reported_username: 'Sample trader',
  status: 'open',
  created_at: `2026-12-14T${String(22 - index).padStart(2, '0')}:15:00Z`,
  updated_at: `2026-12-14T${String(22 - index).padStart(2, '0')}:15:00Z`,
  action_taken: null,
}));

const AdminReports: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState('open');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [itemsData, setItemsData] = useState<any[]>([]); // Add state for items data
  
  // Confirmation dialog states
  const [showDismissDialog, setShowDismissDialog] = useState(false);
  const [showAcceptDialog, setShowAcceptDialog] = useState(false);
  const [selectedReportForAction, setSelectedReportForAction] = useState<Report | null>(null);
  const [openReport, setOpenReport] = useState<Report | null>(null);
  const [productReport, setProductReport] = useState<Report | null>(null);

  // Extract item ID from action_taken field
  const extractItemId = (actionTaken: string | null): string | null => {
    if (!actionTaken) return null;
    
    // Look for pattern "Item "name"" and then find the item by name
    const itemNameMatch = actionTaken.match(/Item "([^"]+)"/);
    if (itemNameMatch) {
      const itemName = itemNameMatch[1];
      // Find the item by name in our fetched items data
      const item = itemsData.find(i => i.name === itemName);
      return item ? item.id : null;
    }
    
    // Fallback: Look for pattern "ID: [uuid]" (legacy format)
    const idMatch = actionTaken.match(/ID:\s*([a-f0-9-]{36})/i);
    return idMatch ? idMatch[1] : null;
  };

  const handleProfileClick = async (userId: string) => {
    // Get current user ID to check if this is their own profile
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    const currentUserId = currentUser?.id;
    
    if (currentUserId === userId) {
      // It's their own profile - navigate to regular profile page
      navigate('/profile');
    } else {
      // It's someone else's profile - navigate to other person profile
      navigate(`/other-person-profile?userId=${userId}`);
    }
  };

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

  // Fetch reports
  useEffect(() => {
    const fetchReports = async () => {
      if (!user || !isAdmin) return;

      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from('reports')
          .select(`
            id,
            reporter_id,
            reported_user_id,
            type,
            message,
            status,
            created_at,
            updated_at,
            action_taken
          `)
          .order('created_at', { ascending: false });

        if (error) throw error;

        // Get all user IDs (reporters + reported users) and fetch profiles
        const reporterIds = [...new Set(data?.map(r => r.reporter_id) || [])];
        const reportedUserIds = [...new Set(data?.map(r => r.reported_user_id).filter(Boolean) || [])];
        const allUserIds = [...new Set([...reporterIds, ...reportedUserIds])];
        
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, username, avatar_url, name')
          .in('id', allUserIds);

        // Get item IDs and fetch item details with owner info
        const itemIds = data?.map(r => extractItemId(r.action_taken)).filter(Boolean) || [];
        let localItemsData: any[] = [];
        let localItemOwnerProfiles: any[] = [];
        
        if (itemIds.length > 0) {
          const { data: items } = await supabase
            .from('items')
            .select('id, name, description, user_id, image_url, image_urls, category, condition, tags, price_range_min, price_range_max')
            .in('id', itemIds);
          
          localItemsData = items || [];
          setItemsData(items || []); // Update state so extractItemId can access it
          
          // Get item owner profiles
          const ownerIds = [...new Set(localItemsData.map(item => item.user_id))];
          if (ownerIds.length > 0) {
            const { data: ownerProfiles } = await supabase
              .from('profiles')
              .select('id, username, avatar_url, name')
              .in('id', [...ownerIds, ...allUserIds]); // Include all user IDs
            
            localItemOwnerProfiles = ownerProfiles || [];
          }
        }

        const formattedReports = data?.map(report => {
          const profile = profiles?.find(p => p.id === report.reporter_id);
          
          // Parse the message to extract actual report type and description
          let displayType: string = report.type;
          let displayMessage: string = report.message;
          
          // Check if message follows format "Item Report - [type]: [description]"
          const messageMatch = report.message.match(/^Item Report - ([^:]+): (.+)$/);
          if (messageMatch) {
            displayType = messageMatch[1];
            displayMessage = messageMatch[2];
          }
          
          // Get item and owner info (for item reports)
          const itemId = extractItemId(report.action_taken);
          const item = localItemsData.find(i => i.id === itemId);
          const itemOwner = item ? localItemOwnerProfiles.find(p => p.id === item.user_id) : null;
          
          // Get reported user info (for profile reports)
          const reportedUser = report.reported_user_id ? profiles?.find(p => p.id === report.reported_user_id) : null;
          
          return {
            ...report,
            // Keep original type for database operations, add display fields
            displayType,
            displayMessage,
            reporter_username: profile?.username || 'Unknown User',
            reporter_avatar_url: profile?.avatar_url,
            reporter_name: profile?.name,
            // Reported user info (for profile reports)
            reported_username: reportedUser?.username,
            reported_avatar_url: reportedUser?.avatar_url,
            reported_name: reportedUser?.name,
            // Item owner info (for item reports)
            item_owner_id: itemOwner?.id,
            item_owner_username: itemOwner?.username,
             item_owner_avatar_url: itemOwner?.avatar_url,
             item_owner_name: itemOwner?.name,
             item_name: item?.name,
             item_id: item?.id,
             item_description: item?.description,
             item_image_url: item?.image_url,
             item_image_urls: item?.image_urls,
             item_category: item?.category,
             item_condition: item?.condition,
             item_tags: item?.tags,
             item_price_min: item?.price_range_min,
             item_price_max: item?.price_range_max
          };
        }) || [];

        setReports([...sampleReports, ...formattedReports]);
      } catch (error) {
        console.error('Error fetching reports:', error);
        toast.error('Failed to load reports');
      } finally {
        setIsLoading(false);
      }
    };

    fetchReports();
  }, [user, isAdmin]);

  const updateReportStatus = async (reportId: string, newStatus: Report['status'], actionTaken?: string) => {
    if (reports.some(report => report.id === reportId && report.isSample)) {
      setReports(prev => prev.map(report => report.id === reportId
        ? { ...report, status: newStatus, action_taken: actionTaken || null }
        : report));
      return;
    }
    try {
      const { error } = await supabase
        .from('reports')
        .update({ 
          status: newStatus,
          action_taken: actionTaken || null,
          updated_at: new Date().toISOString()
        })
        .eq('id', reportId);

      if (error) throw error;

      setReports(prev => prev.map(report => 
        report.id === reportId 
          ? { ...report, status: newStatus, action_taken: actionTaken || null }
          : report
      ));

      
    } catch (error) {
      console.error('Error updating report:', error);
      toast.error('Failed to update report status');
    }
  };

  const getStatusIcon = (status: Report['status']) => {
    switch (status) {
      case 'open': return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'in_progress': return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'resolved': return <CheckCircle className="w-4 h-4 text-green-500" />;
      default: return <AlertCircle className="w-4 h-4" />;
    }
  };

  const getStatusColor = (status: Report['status']) => {
    switch (status) {
      case 'open': return 'destructive';
      case 'in_progress': return 'default';
      case 'resolved': return 'secondary';
      default: return 'default';
    }
  };


  // Handle viewing reported item
  const handleViewItem = (report: Report) => {
    const itemId = extractItemId(report.action_taken);
    if (itemId) {
      setSelectedItemId(itemId);
      setIsItemModalOpen(true);
    } else {
      toast.error('Item ID not found in report');
    }
  };

  // Handle deleting a report
  const handleDeleteReport = async (reportId: string) => {
    const confirmDelete = window.confirm('Are you sure you want to delete this report? This action cannot be undone.');
    
    if (!confirmDelete) return;

    if (reports.some(report => report.id === reportId && report.isSample)) {
      setReports(prev => prev.filter(report => report.id !== reportId));
      return;
    }

    try {
      const { error } = await supabase
        .from('reports')
        .delete()
        .eq('id', reportId);

      if (error) throw error;

      setReports(prev => prev.filter(report => report.id !== reportId));
      toast.success('Report deleted successfully');
    } catch (error) {
      console.error('Error deleting report:', error);
      toast.error('Failed to delete report');
    }
  };

  // Handle dismissing a report (no action taken on item)
  const handleDismissReport = async (reportId: string) => {
    try {
      await updateReportStatus(reportId, 'resolved', 'Report dismissed by admin - No action required. Item remains active on marketplace.');
      toast.success('Report dismissed successfully. Item remains active on marketplace.');
    } catch (error) {
      console.error('Error dismissing report:', error);
      toast.error('Failed to dismiss report');
    }
  };

  // Handle accepting a profile report (ban user progressively)
  const handleAcceptProfileReport = async (report: Report) => {
    if (report.isSample) {
      await updateReportStatus(report.id, 'resolved', 'Sample report accepted — no real account was affected.');
      return;
    }
    if (!report.reported_user_id) {
      toast.error('No reported user ID found in this report');
      return;
    }

    const reportedUserId = report.reported_user_id;
    const violationReason = report.displayMessage || report.message || 'Profile violation';

    try {
      // 1. Get reported user info
      const { data: reportedUser, error: userFetchError } = await supabase
        .from('profiles')
        .select('username, id')
        .eq('id', reportedUserId)
        .single();

      if (userFetchError) {
        console.error('Error fetching reported user:', userFetchError);
        toast.error('Could not find reported user');
        return;
      }

      // 2. Ban the user with progressive penalties
      const { data: banResult, error: banError } = await supabase
        .rpc('ban_user_progressive', {
          target_user_id: reportedUserId,
          admin_user_id: user!.id,
          ban_reason: `Profile report: ${violationReason}`
        });

      if (banError) {
        console.error('Error banning user:', banError);
        throw banError;
      }

      const ban = banResult[0];
      
      // 3. Create notification for the banned user
      const notificationMessage = ban.ban_type === 'permanent' 
        ? `Your account has been permanently banned for: ${violationReason}. This is your ${ban.previous_ban_count + 1} violation.`
        : `Your account has been temporarily suspended for ${ban.ban_duration_days} days for: ${violationReason}. This is your ${ban.previous_ban_count + 1} violation.`;

      const { error: notificationError } = await supabase.rpc('notify_user', {
        p_user_id: reportedUserId,
        p_type: 'violation',
        p_reference_id: report.id,
        p_message: notificationMessage,
        p_action_taken: 'account_suspended'
      });

      if (notificationError) {
        console.error('Error creating notification:', notificationError);
        // Continue even if notification fails
      }

      // 4. Update report status
      const actionTakenText = ban.ban_type === 'permanent'
        ? `User @${reportedUser.username} permanently banned. Reason: ${violationReason}`
        : `User @${reportedUser.username} suspended for ${ban.ban_duration_days} days. Reason: ${violationReason}`;

      await updateReportStatus(
        report.id,
        'resolved',
        actionTakenText
      );

      // Show success message
      const successMessage = ban.ban_type === 'permanent'
        ? `User @${reportedUser.username} has been permanently banned (${ban.previous_ban_count + 1} violations).`
        : `User @${reportedUser.username} has been suspended for ${ban.ban_duration_days} days (${ban.previous_ban_count + 1} violations).`;
      
      toast.success(successMessage);

    } catch (error) {
      console.error('Error accepting profile report:', error);
      toast.error('Failed to process profile report');
    }
  };

  // Handle accepting an item report (remove item and send violation notice)
  const handleAcceptItemReport = async (report: Report) => {
    if (report.isSample) {
      await updateReportStatus(report.id, 'resolved', 'Sample report accepted — no real listing was affected.');
      return;
    }
    const itemId = extractItemId(report.action_taken);
    if (!itemId) {
      toast.error('Cannot find item ID in report');
      return;
    }

    // Use the report message as the violation reason
    const violationReason = report.displayMessage || report.message || 'Inappropriate content';

    try {
      // 1. Get item details and owner info before deletion
      const { data: itemData, error: itemFetchError } = await supabase
        .from('items')
        .select('name, user_id')
        .eq('id', itemId)
        .single();

      if (itemFetchError) throw itemFetchError;

      // 2. Mark the reported item as removed using admin function
      console.log('🔍 Attempting to mark item as removed:', { itemId, itemName: itemData.name });
      
      const { data: updateResult, error: itemError } = await supabase
        .rpc('admin_remove_item', { 
          item_id_param: itemId, 
          reason_param: `Reported for: ${report.message || 'community guidelines violation'}`
        });

      console.log('🔍 Update result:', { updateResult, itemError });

      if (itemError) {
        console.error('❌ Error updating item:', itemError);
        throw itemError;
      }

      if (!updateResult) {
        console.error('❌ No item was updated - item not found or permission denied');
        throw new Error('Failed to update item - item not found or permission denied');
      }

      console.log('✅ Item successfully marked as removed:', updateResult);

      // 3. Increment user strikes
      const { data: strikeCount, error: strikeError } = await supabase
        .rpc('increment_user_strikes', { target_user_id: itemData.user_id });

      if (strikeError) throw strikeError;

      // 4. Send violation notification to user
      const { error: notificationError } = await supabase
        .rpc('send_violation_notification', {
          target_user_id: itemData.user_id,
          item_id: itemId,
          item_name: itemData.name,
          violation_reason: violationReason,
          strike_count: strikeCount
        });

      if (notificationError) throw notificationError;

      // 5. Update report status
      await updateReportStatus(
        report.id, 
        'resolved', 
        `Report accepted - Item "${itemData.name}" removed from marketplace. User notified of violation: ${violationReason}. Strike count: ${strikeCount}/3.`
      );

      // Show success message with strike warning
      let successMessage = `Report accepted. Item removed for: ${violationReason}. User notified (Strike ${strikeCount}/3).`;
      if (strikeCount >= 3) {
        successMessage += ' WARNING: User has reached 3 strikes and is at risk of suspension.';
      }
      
      toast.success(successMessage);

    } catch (error) {
      console.error('Error accepting report:', error);
      toast.error('Failed to process report acceptance');
    }
  };

  const filteredReports = reports.filter(report => report.status === activeTab);

  const goToReport = (delta: number) => {
    if (!openReport || filteredReports.length < 2) return;
    const index = filteredReports.findIndex(r => r.id === openReport.id);
    const nextIndex = index === -1
      ? 0
      : (index + delta + filteredReports.length) % filteredReports.length;
    setOpenReport(filteredReports[nextIndex]);
  };

  if (!user) {
    return (
      <MainLayout>
        <div className="text-center py-8">
          <p>Please log in to access this page.</p>
        </div>
      </MainLayout>
    );
  }

  if (!isAdmin) {
    return (
      <MainLayout>
        <div className="text-center py-8">
          <Flag className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-2xl font-bold mb-2">Access Denied</h2>
          <p className="text-muted-foreground">You don't have permission to view this page.</p>
        </div>
      </MainLayout>
    );
  }

  return (
      <div className="space-y-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="open">Open Reports ({reports.filter(r => r.status === 'open').length})</TabsTrigger>
            <TabsTrigger value="resolved">Resolved ({reports.filter(r => r.status === 'resolved').length})</TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="space-y-4">
            {isLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Card key={i}>
                    <CardContent className="p-6">
                      <div className="animate-pulse space-y-3">
                        <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                        <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                        <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredReports.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <Flag className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No {activeTab} reports</h3>
                  <p className="text-muted-foreground">
                    {activeTab === 'open' ? 'No reports need your attention right now.' : `No reports with ${activeTab.replace('_', ' ')} status.`}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <ul className="space-y-4">
                {filteredReports.map((report) => (
                  <li key={report.id} className="flex items-center gap-3 border-b border-border bg-background py-4">
                    <Button variant="ghost" className="mb-1 h-auto min-w-0 flex-1 justify-start gap-3 px-0 py-2 text-left font-normal text-muted-foreground hover:bg-transparent" aria-label="Open report" onClick={() => setOpenReport(report)}>
                      <ChevronRight className="h-5 w-5 shrink-0 text-primary" />
                      <span className="w-24 shrink-0 text-sm sm:w-32">{format(new Date(report.created_at), "MMM d, yyyy")}</span>
                      <span className="min-w-0 truncate text-sm capitalize text-foreground">{(report.displayType || report.type).replace(/_/g, ' ')}</span>
                      {report.isSample && <Badge variant="outline">Sample</Badge>}
                      {report.status === 'open' && <span className="ml-auto shrink-0 rounded-sm bg-primary px-1.5 py-0.5 text-xs font-medium text-primary-foreground">New</span>}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>

        <Sheet open={!!openReport} onOpenChange={(open) => { if (!open) setOpenReport(null); }}>
          <SheetContent
            side="right"
            overlayClassName="z-[10000]"
            className="z-[10000] flex w-full flex-col overflow-hidden bg-background px-0 pb-0 pt-0 sm:max-w-md"
            closeButton={
              <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label="Previous report"
                  disabled={filteredReports.length < 2}
                  onClick={() => goToReport(-1)}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label="Next report"
                  disabled={filteredReports.length < 2}
                  onClick={() => goToReport(1)}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </div>
            }
          >
            <SheetTitle className="sr-only">Report details</SheetTitle>
            <SheetDescription className="sr-only">Submitted report details and actions.</SheetDescription>
            <div className="flex shrink-0 items-center gap-2 px-5 py-4 pr-24 sm:px-8 sm:pr-24">
              <p className="text-sm text-muted-foreground">Submitted on {openReport ? format(new Date(openReport.created_at), "MMM d, yyyy h:mm a") : ""}</p>
            </div>
            <div key={openReport?.id} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-8">
              {openReport && (() => { const report = openReport; return (
<div className="space-y-6">
                <dl className="space-y-5">
                  <div>
                    <dd className="rounded-md border border-border bg-card px-3 py-2.5 text-base capitalize">{(report.displayType || report.type).replace(/_/g, ' ')}</dd>
                  </div>
                  <div>
                    <dd className="min-h-28 whitespace-pre-wrap break-words rounded-md border border-border bg-card px-3 py-2.5 text-base">{report.displayMessage || report.message || 'Not provided'}</dd>
                  </div>
                  {report.item_name && (
                    <div>
                      <dd>
                        <button type="button" aria-label={`View item: ${report.item_name}`} onClick={() => setProductReport(report)} className="w-full rounded-md border border-border bg-card p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <div className="flex gap-3">
                          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                            {(report.item_image_urls?.[0] || report.item_image_url) ? (
                              <img
                                src={report.item_image_urls?.[0] || report.item_image_url}
                                alt={report.item_name || 'Item'}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">No image</div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-base font-semibold text-foreground">{report.item_name || 'Item'}</div>
                            {report.item_description && (
                              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{report.item_description}</p>
                            )}
                            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-foreground">
                              <span className="truncate">{report.item_category || '—'}</span>
                              <span className="truncate">{report.item_tags?.[0] || '—'}</span>
                              <span className="truncate">{report.item_condition || '—'}</span>
                              <span className="truncate">
                                {report.item_price_min != null && report.item_price_max != null
                                  ? `$${report.item_price_min} - $${report.item_price_max}`
                                  : 'Not specified'}
                              </span>
                            </div>
                          </div>
                        </div>
                        </button>
                      </dd>
                    </div>
                  )}
                </dl>
                <div className="rounded-lg border border-border p-4 sm:p-5">
                   <div>
                     <div className="flex flex-col gap-6">
                       {/* Date and Report Details on the left */}
                       <div className="w-full">
                         <div className="text-sm text-muted-foreground mb-4">
                           {format(new Date(report.created_at), "MMM d, yyyy h:mm a")}
                         </div>
                         
                         {/* Report Details */}
                         <div>
                           <div className="space-y-3">
                              <div className="font-semibold text-lg text-gray-900 capitalize">
                                {(report.displayType || report.type).replace(/_/g, ' ')}
                              </div>
                              <p className="text-base text-muted-foreground leading-relaxed">{report.displayMessage || report.message}</p>
                           </div>
                         </div>
                       </div>
                        
                        {/* Profiles column in the middle */}
                        <div className="flex flex-col items-center gap-4">
                          {/* Reporter Profile */}
                          <div 
                            className="flex gap-3 items-center cursor-pointer bg-gray-50 p-3 rounded-lg border border-gray-200 w-full"
                            onClick={() => handleProfileClick(report.reporter_id)}
                          >
                            <div className="w-11 h-11 rounded-full profile-icon-border cursor-pointer flex items-center justify-center bg-primary text-primary-foreground font-semibold text-sm flex-shrink-0">
                              {report.reporter_avatar_url ? (
                                <img
                                  src={report.reporter_avatar_url}
                                  alt={report.reporter_name || report.reporter_username}
                                  className="w-full h-full rounded-full object-cover"
                                />
                              ) : (
                                <span>
                                  {(report.reporter_username || "U").substring(0, 2).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-gray-900 cursor-pointer truncate">
                                  {report.reporter_name || report.reporter_username || "Unknown User"}
                                </span>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <span className="text-yellow-500">★</span>
                                  <span className="text-sm text-gray-600">No reviews</span>
                                </div>
                              </div>
                               <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                                 <span>Reporter • Since 2024</span>
                               </div>
                            </div>
                           </div>

                           {/* Reported User Profile (for profile reports) */}
                           {report.reported_user_id && (
                             <div 
                               className="flex gap-3 items-center cursor-pointer bg-red-50 p-3 rounded-lg border border-red-200 w-full"
                               onClick={() => handleProfileClick(report.reported_user_id!)}
                             >
                               <div className="w-11 h-11 rounded-full profile-icon-border cursor-pointer flex items-center justify-center bg-red-600 text-white font-semibold text-sm flex-shrink-0">
                                 {report.reported_avatar_url ? (
                                   <img
                                     src={report.reported_avatar_url}
                                     alt={report.reported_name || report.reported_username}
                                     className="w-full h-full rounded-full object-cover"
                                   />
                                 ) : (
                                   <span>
                                     {(report.reported_username || "U").substring(0, 2).toUpperCase()}
                                   </span>
                                 )}
                               </div>
                               <div className="min-w-0 flex-1">
                                 <div className="flex items-center gap-2">
                                    <span className="font-semibold text-gray-900 cursor-pointer truncate">
                                     {report.reported_name || report.reported_username || "Unknown User"}
                                   </span>
                                   <div className="flex items-center gap-1 flex-shrink-0">
                                     <span className="text-yellow-500">★</span>
                                     <span className="text-sm text-gray-600">No reviews</span>
                                   </div>
                                 </div>
                                  <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                                    <span>Reported User • Since 2024</span>
                                  </div>
                               </div>
                             </div>
                           )}

                           {/* Item Owner Profile (for item reports) */}
                           {report.item_owner_id && (
                            <div 
                              className="flex gap-3 items-center cursor-pointer bg-blue-50 p-3 rounded-lg border border-blue-200 w-full"
                              onClick={() => handleProfileClick(report.item_owner_id!)}
                            >
                              <div className="w-11 h-11 rounded-full profile-icon-border cursor-pointer flex items-center justify-center bg-blue-600 text-white font-semibold text-sm flex-shrink-0">
                                {report.item_owner_avatar_url ? (
                                  <img
                                    src={report.item_owner_avatar_url}
                                    alt={report.item_owner_name || report.item_owner_username}
                                    className="w-full h-full rounded-full object-cover"
                                  />
                                ) : (
                                  <span>
                                    {(report.item_owner_username || "U").substring(0, 2).toUpperCase()}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-gray-900 cursor-pointer truncate">
                                    {report.item_owner_name || report.item_owner_username || "Unknown User"}
                                  </span>
                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    <span className="text-yellow-500">★</span>
                                    <span className="text-sm text-gray-600">No reviews</span>
                                  </div>
                                </div>
                                 <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                                   <span>Item Owner • Since 2024</span>
                                 </div>
                              </div>
                            </div>
                          )}
                        </div>
                     </div>
                  </div>
                </div>
                </div>
              ); })()}
            </div>
            {openReport && (
              <div className="shrink-0 border-t border-border px-5 py-4 sm:px-8">
                {openReport.status === 'resolved' ? (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-muted-foreground">Action Taken</span>
                    {openReport.action_taken?.includes('dismissed') ? (
                      <div className="inline-flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        Dismissed
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-2 px-3 py-2 bg-red-100 text-red-700 rounded-lg text-sm font-medium">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Accepted
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid w-full grid-cols-2 items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedReportForAction(openReport);
                        setShowDismissDialog(true);
                      }}
                      className="w-full justify-center whitespace-nowrap"
                    >
                      Dismiss
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => {
                        setSelectedReportForAction(openReport);
                        setShowAcceptDialog(true);
                      }}
                      className="w-full justify-center whitespace-nowrap"
                    >
                      Accept
                    </Button>
                  </div>
                )}
              </div>
            )}
          </SheetContent>
          {productReport && (
            <ExploreItemModal
              key={productReport.id}
              open
              aboveReportPanel
              hideActions
              userProfile={productReport.isSample ? {
                name: productReport.reported_name || productReport.reported_username || 'Sample trader',
                username: productReport.reported_username || 'Sample trader',
                avatar_url: productReport.reported_avatar_url || '',
                created_at: productReport.created_at,
              } : undefined}
              item={{
                id: productReport.item_id || extractItemId(productReport.action_taken) || `sample-item-${productReport.id}`,
                name: productReport.item_name,
                image: productReport.item_image_urls?.[0] || productReport.item_image_url || '',
                image_urls: productReport.item_image_urls,
                description: productReport.item_description,
                category: productReport.item_category,
                condition: productReport.item_condition,
                tags: productReport.item_tags,
                priceRangeMin: productReport.item_price_min,
                priceRangeMax: productReport.item_price_max,
                user_id: productReport.item_owner_id || (productReport.isSample ? productReport.reported_user_id : undefined),
              }}
              images={productReport.item_image_urls || (productReport.item_image_url ? [productReport.item_image_url] : [])}
              onClose={() => setProductReport(null)}
            />
          )}
        </Sheet>

        {/* Reported Item Modal */}
        <ReportedItemModal
          isOpen={isItemModalOpen}
          onClose={() => {
            setIsItemModalOpen(false);
            setSelectedItemId(null);
          }}
          itemId={selectedItemId}
        />

        {/* Dismiss Confirmation Dialog */}
        <AlertDialog open={showDismissDialog} onOpenChange={setShowDismissDialog}>
          <AlertDialogContent className="z-[10001]" overlayClassName="z-[10001]" onOverlayClick={() => {
            setShowDismissDialog(false);
            setSelectedReportForAction(null);
          }}>
            <AlertDialogHeader>
              <AlertDialogTitle>Dismiss Report</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to dismiss this report? The reported item will remain active on the marketplace and no action will be taken against the user.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (selectedReportForAction) {
                    handleDismissReport(selectedReportForAction.id);
                  }
                  setShowDismissDialog(false);
                  setSelectedReportForAction(null);
                  setOpenReport(null);
                }}
              >
                Dismiss Report
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Accept Confirmation Dialog */}
        <AlertDialog open={showAcceptDialog} onOpenChange={setShowAcceptDialog}>
          <AlertDialogContent className="z-[10001]" overlayClassName="z-[10001]">
            <AlertDialogHeader>
              <AlertDialogTitle>Accept Report</AlertDialogTitle>
              <AlertDialogDescription>
                {selectedReportForAction?.isSample ? (
                  'Accept this sample report? This is a practice action only; no real users or listings will be affected.'
                ) : selectedReportForAction && extractItemId(selectedReportForAction.action_taken) ? (
                  <>
                    Are you sure you want to accept this report? This will:
                    <br />• <strong>Permanently delete</strong> the item from the user's profile
                    <br />• Add a strike to the user's account
                    <br />• Send a violation notification to the user
                    <br />• This action cannot be undone
                  </>
                ) : (
                  <>
                    Are you sure you want to accept this profile report? This will:
                    <br />• <strong>Suspend or ban</strong> the reported user (15 days → 30 days → permanent)
                    <br />• Send a violation notification to the user
                    <br />• Record the violation in their account history
                    <br />• This action cannot be undone
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (selectedReportForAction) {
                    // Determine if this is a profile or item report
                    const itemId = extractItemId(selectedReportForAction.action_taken);
                    if (itemId) {
                      // It's an item report
                      handleAcceptItemReport(selectedReportForAction);
                    } else {
                      // It's a profile report
                      handleAcceptProfileReport(selectedReportForAction);
                    }
                  }
                  setShowAcceptDialog(false);
                  setSelectedReportForAction(null);
                  setOpenReport(null);
                }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Accept Report
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
  );
};

export default AdminReports;