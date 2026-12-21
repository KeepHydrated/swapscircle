
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { X, Check } from 'lucide-react';
import { Item } from '@/types/item';
import { supabase } from '@/integrations/supabase/client';
import { toast } from "@/hooks/use-toast";
import { useNavigate } from '@/lib/router-compat';

interface TradeItemSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetItem: Item | null;
  targetItemOwnerId?: string | undefined;
  preSelectedItemId?: string | undefined; // Pre-select a specific item (e.g., matched item)
}

const TradeItemSelectionModal: React.FC<TradeItemSelectionModalProps> = ({
  isOpen,
  onClose,
  targetItem,
  targetItemOwnerId,
  preSelectedItemId
}) => {
  const [myItems, setMyItems] = useState<Item[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [resolvedOwnerId, setResolvedOwnerId] = useState<string | undefined>(targetItemOwnerId);
  const navigate = useNavigate();

  // Reset selection when modal opens/closes, pre-select if provided
  useEffect(() => {
    if (!isOpen) {
      setSelectedItemIds([]);
      setResolvedOwnerId(undefined);
    } else {
      if (preSelectedItemId) {
        setSelectedItemIds([preSelectedItemId]);
      }
      // Validate UUID format helper
      const isValidUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      
      // Set or resolve owner ID - always validate UUID format
      const providedOwnerId = targetItemOwnerId || targetItem?.user_id;
      if (providedOwnerId && isValidUuid(providedOwnerId)) {
        setResolvedOwnerId(providedOwnerId);
      } else if (targetItem?.id && isValidUuid(targetItem.id)) {
        // Fetch owner from database if not provided
        const fetchOwner = async () => {
          const { data } = await supabase
            .from('items')
            .select('user_id')
            .eq('id', targetItem.id)
            .maybeSingle();
          if (data?.user_id) {
            setResolvedOwnerId(data.user_id);
          } else {
            // Use a mock owner ID for demo/mock items
            console.warn('Using mock owner for item:', targetItem.id);
            setResolvedOwnerId('00000000-0000-0000-0000-000000000001');
          }
        };
        fetchOwner();
      } else {
        // Fallback mock owner for non-UUID demo items
        console.warn('Using mock owner fallback for item:', targetItem?.id);
        setResolvedOwnerId('00000000-0000-0000-0000-000000000001');
      }
    }
  }, [isOpen, preSelectedItemId, targetItemOwnerId, targetItem?.id]);

  // Fetch user's items
  useEffect(() => {
    const fetchMyItems = async () => {
      if (!isOpen) return;
      
      setLoading(true);
      try {
        const { data: session } = await supabase.auth.getSession();
        if (!session?.session?.user) {
          navigate('/auth');
          onClose();
          return;
        }

        const { data: items, error } = await supabase
          .from('items')
          .select('*')
          .eq('user_id', session.session.user.id)
          .eq('is_available', true)
          .eq('is_hidden', false)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching user items:', error);
          toast({
            title: "Error",
            description: "Failed to load your items.",
          });
          return;
        }

        const mappedItems: Item[] = (items || []).map(item => ({
          id: item.id,
          name: item.name,
          image: item.image_url || '/placeholder.svg',
          category: item.category ?? undefined,
          condition: item.condition ?? undefined,
          description: item.description ?? undefined,
          tags: item.tags ?? undefined,
          priceRangeMin: item.price_range_min ?? undefined,
          priceRangeMax: item.price_range_max ?? undefined,
        }));

        setMyItems(mappedItems);
      } catch (error) {
        console.error('Error fetching items:', error);
        toast({
          title: "Error",
          description: "Failed to load your items.",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchMyItems();
  }, [isOpen]);

  const toggleItemSelection = (itemId: string) => {
    setSelectedItemIds(prev => {
      if (prev.includes(itemId)) {
        return prev.filter(id => id !== itemId);
      } else {
        return [...prev, itemId];
      }
    });
  };

  const handleConfirmTrade = async () => {
    if (selectedItemIds.length === 0) {
      toast({
        title: "Error",
        description: "Please select at least one item to trade.",
      });
      return;
    }

    const isValidUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    if (!targetItem || !resolvedOwnerId) {
      toast({
        title: "Error",
        description: "Could not determine the item owner. Please try again.",
      });
      return;
    }

    // Validate all IDs are proper UUIDs before inserting
    if (!isValidUuid(resolvedOwnerId) || !isValidUuid(targetItem.id) || selectedItemIds.some(id => !isValidUuid(id))) {
      toast({
        title: "Error",
        description: "This item is from demo data and cannot be traded. Try trading with real items from other users.",
      });
      return;
    }

    setCreating(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.user) {
        navigate('/auth');
        onClose();
        return;
      }

      // Create trade conversation with multiple items
      const { data: tradeConversation, error: tradeError } = await supabase
        .from('trade_conversations')
        .insert({
          requester_id: session.session.user.id,
          owner_id: resolvedOwnerId,
          requester_item_id: selectedItemIds[0]!, // First item for backwards compatibility
          requester_item_ids: selectedItemIds, // All selected items
          owner_item_id: targetItem.id,
          status: 'pending'
        })
        .select('*')
        .single();

      if (tradeError) {
        console.error('Error creating trade conversation:', tradeError);
        toast({
          title: "Error",
          description: "Failed to create trade request.",
        });
        return;
      }

      // Create initial message in trade_messages table
      const selectedItemNames = myItems
        .filter(item => selectedItemIds.includes(item.id))
        .map(item => item.name)
        .join(', ');
      
      const itemWord = selectedItemIds.length === 1 ? 'item' : 'items';
      const messageContent = `Hi! I'm interested in trading my ${itemWord} (${selectedItemNames}) for your ${targetItem.name}. Let me know if you're interested!`;

      const { error: messageError } = await supabase
        .from('trade_messages')
        .insert({
          conversation_id: tradeConversation.id,
          sender_id: session.session.user.id,
          message: messageContent
        });

      if (messageError) {
        console.error('Error creating initial message:', messageError);
      }


      onClose();
      // Navigate to messages page with the new conversation selected
      navigate(`/messages?conversation=${tradeConversation.id}`);

    } catch (error) {
      console.error('Error creating trade:', error);
      toast({
        title: "Error",
        description: "Failed to zcreate trade request.",
      });
    } finally {
      setCreating(false);
    }
  };

  const selectedItems = myItems.filter(item => selectedItemIds.includes(item.id));

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="z-[10050] w-screen max-w-none h-[100dvh] max-h-[100dvh] rounded-none border-0 pt-16 xl:max-w-4xl xl:w-[95vw] xl:h-[85vh] xl:max-h-[85vh] xl:rounded-lg xl:border xl:my-8 xl:pt-0 flex flex-col p-0 overflow-hidden">
        <DialogTitle className="sr-only">Select Items to Trade</DialogTitle>
        <DialogDescription className="sr-only">
          Choose which of your items you want to trade for {targetItem?.name}
        </DialogDescription>

        {/* Header */}
        <div className="p-4 border-b border-border bg-background flex-shrink-0">
          
          <div className="flex items-start gap-3">
            {targetItem?.image && (
              <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 border border-border">
                <img 
                  src={targetItem.image} 
                  alt={targetItem.name} 
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div>
              <h2 className="text-base font-semibold mb-0.5">Select Items to Trade</h2>
              <p className="text-sm text-muted-foreground">
                Choose one or more items to trade for <span className="font-medium text-foreground">{targetItem?.name}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-6 pt-4 min-h-0">
          {loading ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
            </div>
          ) : myItems.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">You don't have any items to trade yet.</p>
              <p className="text-sm text-muted-foreground/70 mt-2">Post some items first to start trading!</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 pb-4">
              {myItems.map((item) => {
                const isSelected = selectedItemIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`relative cursor-pointer overflow-hidden rounded-xl border-2 transition-all hover:shadow-md ${
                      isSelected
                        ? 'border-trademate-blue'
                        : 'border-border hover:border-border/80'
                    }`}
                    onClick={() => toggleItemSelection(item.id)}
                  >
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-6 h-6 bg-trademate-blue rounded-full flex items-center justify-center z-10">
                        <Check className="w-4 h-4 text-white" />
                      </div>
                    )}
                    
                    <div className="aspect-square overflow-hidden bg-muted">
                      <img
                        src={item.image || '/placeholder.svg'}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    
                    <div className="p-3">
                      <h3 className="font-semibold text-sm text-foreground truncate" title={item.name}>{item.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-muted-foreground">
                          {item.priceRangeMin && item.priceRangeMax
                            ? `$${item.priceRangeMin} - $${item.priceRangeMax}`
                            : item.priceRangeMin
                              ? `$${item.priceRangeMin}+`
                              : 'Price not set'}
                        </span>
                        {item.condition && (
                          <span className="text-xs px-2 py-0.5 bg-muted rounded-full text-muted-foreground">
                            {item.condition}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {myItems.length > 0 && (
          <div className="px-3 py-2 border-t border-border bg-muted/50 flex-shrink-0">
            <div className="flex items-center gap-4">
              <div className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden pt-2 pr-2.5 min-h-[48px]">
                <div className="flex gap-3">
                  {myItems
                    .filter((i) => selectedItemIds.includes(i.id))
                    .map((i) => (
                      <div key={i.id} className="relative flex-shrink-0 group">
                        <img
                          src={i.image}
                          alt={i.name}
                          title={i.name}
                          className="w-10 h-10 rounded-lg object-cover border border-border"
                        />
                        <button
                          onClick={() => setSelectedItemIds(selectedItemIds.filter((id) => id !== i.id))}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-foreground text-background rounded-full flex items-center justify-center shadow-md"
                          aria-label={`Remove ${i.name}`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              <div className="flex gap-2 flex-shrink-0">
                <button
                  onClick={onClose}
                  className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmTrade}
                  disabled={selectedItemIds.length === 0 || creating}
                  className="bg-trademate-blue hover:bg-trademate-blue/90 disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-1.5 rounded-lg transition-colors"
                >
                  {creating ? 'Sending...' : `Suggest${selectedItemIds.length > 0 ? ` (${selectedItemIds.length})` : ''}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TradeItemSelectionModal;
