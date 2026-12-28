import ProfileHoverCard from '@/components/profile/ProfileHoverCard';
import React from 'react';
import { Link, useLocation } from '@/lib/router-compat';
import { useTradeConversations } from '@/hooks/useTradeConversations';
import { fetchTradeMessages, sendTradeMessage } from '@/services/tradeService';
import { fetchUserReviews } from '@/services/authService';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import SupportChat from '@/components/chat/SupportChat';
import { useIsMobile } from '@/hooks/use-mobile';
import { useIsTablet } from '@/hooks/use-tablet';
import { Button } from '@/components/ui/button';
import { ArrowLeft, MessageSquare, Info, ChevronLeft, ChevronRight, X } from 'lucide-react';

import { Calendar, MapPin, Clock, Star } from 'lucide-react';
import TradeDetailsTabs from '@/components/messages/details/TradeDetailsTabs';
import MessageInput from '@/components/messages/MessageInput';

// Force scroll helper for tablet/mobile
const forceScrollToBottom = () => {
  console.log('🔍 FORCE SCROLL: Looking for message containers...');
  
  // Try multiple selectors to find the message container
  const selectors = [
    '[data-messages-container]',
    '.overflow-y-auto.p-4.bg-white',  // The actual container class in Messages.tsx
    '.flex-1.overflow-y-auto.p-4.bg-white',
    '.space-y-4'  // The messages wrapper
  ];
  
  let foundContainer = false;
  
  selectors.forEach((selector, selectorIndex) => {
    const containers = document.querySelectorAll(selector);
    console.log(`📦 FORCE SCROLL: Selector ${selectorIndex} (${selector}): Found ${containers.length} containers`);
    
    containers.forEach((container, index) => {
      if (container instanceof HTMLElement && container.scrollHeight > container.clientHeight) {
        const beforeScroll = container.scrollTop;
        const scrollHeight = container.scrollHeight;
        container.scrollTop = scrollHeight;
        foundContainer = true;
        console.log(`📱 FORCE SCROLL: Scrolled selector ${selectorIndex} container ${index}: before=${beforeScroll}, height=${scrollHeight}, after=${container.scrollTop}`);
      }
    });
  });
  
  if (!foundContainer) {
    console.log('❌ FORCE SCROLL: No scrollable containers found');
  }
};
import TradeMessageBubble from '@/components/messages/TradeMessageBubble';
import TradeRequestMessage from '@/components/messages/TradeRequestMessage';
import { updateTradeAcceptance, rejectTrade, updateTradeStatus, fetchUserTradeConversations } from '@/services/tradeService';

// The button that swaps the chat for the trade details, as on the phone app: their item's photo with
// yours on its corner, plus a small "i". Filled blue while the details are showing.
const itemPhoto = (item: any): string | null => item?.image_urls?.[0] || item?.image_url || item?.image || null;
const TradeInfoButton = ({ pair, active, onClick }: { pair: any; active: boolean; onClick: () => void }) => {
  const theirs = itemPhoto(pair?.item2);
  const mine = itemPhoto(pair?.item1);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={active ? 'Back to chat' : 'Trade details'}
      aria-pressed={active}
      data-testid="trade-details-button"
      className={`flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border py-[5px] pl-[5px] pr-[10px] transition-colors ${active ? 'border-trademate-blue bg-trademate-blue text-white' : 'border-gray-200 bg-gray-100 text-foreground hover:bg-gray-200'}`}
    >
      {theirs && (
        <span className={`relative block h-8 w-8 ${mine ? 'mr-1' : ''}`}>
          <img src={theirs} alt="" className="h-8 w-8 rounded-full object-cover" />
          {mine && (
            <img
              src={mine}
              alt=""
              className={`absolute -bottom-[3px] -right-[5px] h-[18px] w-[18px] rounded-full border-2 object-cover ${active ? 'border-trademate-blue' : 'border-gray-100'}`}
            />
          )}
        </span>
      )}
      <Info className="h-[18px] w-[18px]" />
    </button>
  );
};

const Messages = () => {
  const {
    conversations,
    exchangePairs,
    activeConversation,
    setActiveConversation,
    activeChat,
    selectedPair,
    selectedPairId,
    handlePairSelect,
    handleSendFirstMessage,
    handleTradeCompleted,
    resetSelectedPair,
    loading
  } = useTradeConversations();

  const [messageText, setMessageText] = useState('');
  const [selectedItem, setSelectedItem] = useState<'item1' | 'item2'>('item2');
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const leftListRef = useRef<HTMLDivElement>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const location = useLocation();
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();
  const [currentView, setCurrentView] = useState<'conversations' | 'chat'>('conversations');
  const [currentMobileView, setCurrentMobileView] = useState<'messages' | 'details'>('messages');
  
  // Width detector state
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 0);
  const showThreeColumns = windowWidth > 1120;
  
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  // Get current user ID and email
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  
  useEffect(() => {
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);
      setCurrentUserEmail(user?.email || null);
    };
    getCurrentUser();
  }, []);

  // Real-time message updates for active conversation
  useEffect(() => {
    if (!activeConversation || !currentUserId) {
      console.log('Skipping real-time setup:', { activeConversation, currentUserId });
      return;
    }

    console.log('Setting up real-time subscription for trade messages:', activeConversation);

    const channel = supabase
      .channel(`trade_messages_${activeConversation}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${activeConversation}`,
      }, (payload) => {
        console.log('🔥 Real-time INSERT received:', payload);
        const newMessage = payload.new as any;
        
        // Only add messages that are not from the current user (to avoid duplicates from optimistic updates)
        if (newMessage.sender_id !== currentUserId) {
          console.log('Adding new message from other user to cache');
          queryClient.setQueryData(['trade-messages', activeConversation], (old: any[]) => {
            if (!old) return [newMessage];
            
            // Avoid duplicates by checking if message already exists
            const exists = old.some(msg => msg.id === newMessage.id);
            if (exists) {
              console.log('Message already exists, skipping');
              return old;
            }
            
            return [...old, newMessage];
          });
        } else {
          console.log('Skipping own message to avoid duplicate');
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${activeConversation}`,
      }, (payload) => {
        console.log('🔥 Real-time UPDATE received:', payload);
        const updatedMessage = payload.new as any;
        
        // Update the query cache with the updated message
        queryClient.setQueryData(['trade-messages', activeConversation], (old: any[]) => {
          if (!old) return [updatedMessage];
          
          return old.map(msg => 
            msg.id === updatedMessage.id ? updatedMessage : msg
          );
        });
      })
      .subscribe((status, error) => {
        console.log('🔥 Real-time subscription status:', status);
        if (error) {
          console.error('🔥 Real-time subscription error:', error);
        }
        if (status === 'SUBSCRIBED') {
          console.log('✅ Successfully subscribed to real-time messages for conversation:', activeConversation);
        }
      });

    return () => {
      console.log('🧹 Cleaning up real-time subscription for conversation:', activeConversation);
      supabase.removeChannel(channel);
    };
  }, [activeConversation, currentUserId, queryClient]);

  // Fetch messages for active conversation
  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['trade-messages', activeConversation],
    queryFn: () => activeConversation ? fetchTradeMessages(activeConversation) : Promise.resolve([]),
    enabled: !!activeConversation,
  });

  // Fetch reviews for the active chat partner
  const { data: partnerReviews = [] } = useQuery({
    queryKey: ['partner-reviews', activeChat?.otherUserProfile?.id],
    queryFn: () => activeChat?.otherUserProfile?.id ? fetchUserReviews(activeChat.otherUserProfile.id) : Promise.resolve([]),
    enabled: !!activeChat?.otherUserProfile?.id,
  });

  // Average of the partner's reviews, shown beside their name the way the profile page shows it.
  const partnerRating = partnerReviews.length
    ? partnerReviews.reduce((sum: number, review: { rating?: number | null }) => sum + (review.rating ?? 0), 0) / partnerReviews.length
    : 0;

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: ({ conversationId, message }: { conversationId: string; message: string }) =>
      sendTradeMessage(conversationId, message),
    onMutate: async ({ conversationId, message }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['trade-messages', conversationId] });
      
      // Snapshot the previous value
      const previousMessages = queryClient.getQueryData(['trade-messages', conversationId]);
      
      // Optimistically update to the new value
      const optimisticMessage = {
        id: `temp-${Date.now()}`,
        message,
        sender_id: currentUserId,
        created_at: new Date().toISOString(),
        sender_profile: {
          id: currentUserId,
          username: 'You'
        }
      };
      
      queryClient.setQueryData(['trade-messages', conversationId], (old: any[]) => 
        old ? [...old, optimisticMessage] : [optimisticMessage]
      );
      
      return { previousMessages };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousMessages) {
        queryClient.setQueryData(['trade-messages', variables.conversationId], context.previousMessages);
      }
      console.error('Error sending message:', err);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trade-messages', activeConversation] });
      setMessageText('');
    },
  });

  const handleSendMessage = () => {
    if (!messageText.trim() || !activeConversation) return;
    
    sendMessageMutation.mutate({
      conversationId: activeConversation,
      message: messageText.trim()
    });
  };

  const handleSelectItem = (item: 'item1' | 'item2') => {
    setSelectedItem(item);
  };

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages]);

  // Function to trigger scroll (for image loading)
  const handleScrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  // Ensure the entire content is visible on initial render
  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [activeConversation]);

  // Sync selection from URL params to ensure left column highlights correct chat
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const convId = params.get('conversation');
    const partnerId = params.get('partnerId');
    if (convId) {
      setActiveConversation(convId);
      const pair = exchangePairs.find(p => p.partnerId === convId);
      if (pair) handlePairSelect(convId, pair.id);
      // Switch to chat view on mobile/tablet when navigating via URL
      if (isMobile || isTablet) {
        setCurrentView('chat');
      }
    } else if (partnerId) {
      const byPartner = conversations.find(c => c.otherUserProfile?.id === partnerId);
      if (byPartner) {
        setActiveConversation(byPartner.id);
        const pair = exchangePairs.find(p => p.partnerId === byPartner.id);
        if (pair) handlePairSelect(byPartner.id, pair.id);
        // Switch to chat view on mobile/tablet when navigating via URL
        if (isMobile || isTablet) {
          setCurrentView('chat');
        }
      }
    }
  }, [location.search, conversations, exchangePairs, isMobile, isTablet]);

  // Ensure the selected conversation is scrolled into view in the left list
  useEffect(() => {
    if (!activeConversation) return;
    const el = document.querySelector(`[data-conv-id="${activeConversation}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [activeConversation, conversations]);

  // Simple scroll to bottom when switching to chat view
  useEffect(() => {
    if ((isMobile || isTablet) && currentView === 'chat' && activeConversation) {
      // Single scroll attempt with reasonable delay
      setTimeout(() => {
        forceScrollToBottom();
      }, 300);
    }
  }, [currentView, activeConversation, isMobile, isTablet]);

  if (loading) {
    return (
      <div className="flex flex-col h-screen pt-16">
        <div className="flex justify-center items-center flex-1">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
        </div>
      </div>
    );
  }

  
  console.log('🖥️ MESSAGES PAGE DEBUG:', { 
    isMobile, 
    isTablet, 
    currentView, 
    activeConversation, 
    windowWidth: typeof window !== 'undefined' ? window.innerWidth : 'unknown',
    shouldUseMobileLayout: isMobile || isTablet,
    isDesktop: !isMobile && !isTablet
  });

  return (
    <div className="flex flex-col h-screen pt-16">
      {/* Mobile Layout Only */}
      {isMobile ? (
        <div className="flex-1 overflow-hidden">
          {currentView === 'conversations' ? (
            /* Conversations List Only */
            <div className="h-full flex flex-col">
              {(conversations.length > 0) ? (
                <div className="flex-1 overflow-y-auto">
                  
                  {conversations.map((conversation) => {
                    const exchangePair = exchangePairs.find(pair => pair.partnerId === conversation.id);
                    
                    return (
                      <div 
                        key={conversation.id}
                        data-conv-id={conversation.id}
                        className={`px-4 py-3 border-b border-gray-200 cursor-pointer hover:bg-gray-100 ${activeConversation === conversation.id ? 'bg-trademate-blue/10 shadow-[inset_4px_0_0_0_#1E3A8A]' : ''}`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          console.log('Mobile conversation clicked:', conversation.id);
                          setActiveConversation(conversation.id);
                          setSelectedItem('item2');
                          setCurrentView('chat');
                          
                          // Single scroll attempt after reasonable delay
                          setTimeout(() => {
                            forceScrollToBottom();
                          }, 500);
                          
                          const matchingPair = exchangePairs.find(pair => pair.partnerId === conversation.id);
                          if (matchingPair) {
                            handlePairSelect(conversation.id, matchingPair.id);
                          } else {
                            resetSelectedPair();
                          }
                        }}
                      >
                        <div className="flex items-center gap-4">
                          <Avatar className="h-12 w-12 !ring-0 !shadow-none bg-transparent profile-icon-border">
                            {conversation.isSupport && !conversation.otherUserProfile?.avatar_url ? (
                              <AvatarFallback className="bg-trademate-blue text-white font-bold">SC</AvatarFallback>
                            ) : (
                              <>
                                <AvatarImage 
                                  src={conversation.otherUserProfile?.avatar_url || undefined} 
                                  alt={`${conversation.name}'s avatar`} 
                                  className="object-cover"
                                />
                                <AvatarFallback className="bg-primary text-primary-foreground font-bold">
                                  {conversation.name.substring(0, 1).toUpperCase()}
                                </AvatarFallback>
                              </>
                            )}
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center mb-1.5">
                              <div className="flex items-center gap-2">
                                <div className="relative top-3 font-medium truncate">
                                  {conversation.name}
                                </div>
                                {conversation.isSupport && (
                                  <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full shrink-0">Support</span>
                                )}
                              </div>
                              <span className="text-xs text-gray-500 flex-shrink-0">{conversation.time}</span>
                            </div>
                            
                            <div className="flex items-center justify-between gap-3">
                              <p className="relative -top-1 text-sm text-gray-600 min-w-0 flex-1 truncate">{conversation.lastMessage || "No messages yet"}</p>
                              {!conversation.isSupport && exchangePair && (
                                <div className="relative shrink-0 h-12 w-12 mb-1">
  <img src={exchangePair.item2?.image_urls?.[0] || exchangePair.item2?.image_url || exchangePair.item2?.image || "/placeholder.svg"} alt={exchangePair.item2?.name || "Trade item"} className="h-12 w-12 rounded-full object-cover" />
  <img src={exchangePair.item1?.image_urls?.[0] || exchangePair.item1?.image_url || exchangePair.item1?.image || "/placeholder.svg"} alt={exchangePair.item1?.name || "Trade item"} className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full object-cover ring-2 ring-white" />
</div>
                            )}
                              </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
               ) : (
                 <div className="flex items-center justify-center h-full">
                   <div className="text-center">
                     <p className="text-gray-500">No messages yet</p>
                    <p className="text-sm text-gray-400 mt-2">Start trading to begin conversations!</p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Chat View with Back Button */
            <div className="h-full flex flex-col">
              {/* Mobile Header with Back Button and Toggle */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-white">
                <div className="flex items-center gap-3">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => {
                      setCurrentView('conversations');
                    }}
                    className="p-2"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </Button>
                  <Avatar className="h-8 w-8">
                    {false ? (
                      <AvatarFallback className="bg-trademate-blue text-white font-bold text-xs">SC</AvatarFallback>
                    ) : (
                      <>
                        <AvatarImage 
                          src={activeChat?.otherUserProfile?.avatar_url || undefined} 
                          alt={`${activeChat?.name}'s avatar`} 
                          className="object-cover"
                        />
                        <AvatarFallback className="bg-primary text-primary-foreground font-bold">
                          {(activeChat?.name)?.substring(0, 1).toUpperCase()}
                        </AvatarFallback>
                      </>
                    )}
                  </Avatar>
                  {activeChat?.isSupport ? (
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-lg">{activeChat?.name}</span>
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Support</span>
                    </div>
                  ) : (
                    <Link 
                      to={`/other-person-profile?userId=${activeChat?.otherUserProfile?.id}`}
                      className="font-medium text-lg no-underline hover:no-underline focus:outline-hidden focus-visible:outline-hidden"
                    >
                      {activeChat?.name}
                    </Link>
                  )}
                </div>
                
                {/* Toggle Details - Mobile Only */}
                {isMobile && (
                  <TradeInfoButton
                    pair={selectedPair}
                    active={currentMobileView === 'details'}
                    onClick={() => {
                      if (currentMobileView === 'details') {
                        setCurrentMobileView('messages');
                        // Force scroll to bottom when switching back to messages
                        [100, 300, 500, 800].forEach((delay) => {
                          setTimeout(() => {
                            forceScrollToBottom();
                          }, delay);
                        });
                      } else {
                        setCurrentMobileView('details');
                      }
                    }}
                  />
                )}
              </div>
              
              {/* Mobile/Tablet Chat Content */}
              <div className="flex-1 flex min-h-0 bg-background">
                {/* Messages Area - Full width on mobile when showing messages, shared on tablet */}
                {isMobile && currentMobileView === 'messages' ? (
                  <div className="flex-1 flex flex-col min-h-0">
                    {activeConversation ? (
                      <>
                        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 bg-white min-h-0">
                          {messagesLoading ? (
                            <div className="flex justify-center items-center h-full">
                              <div className="animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full"></div>
                            </div>
                          ) : messages.length > 0 ? (
                            <div className="flex flex-col space-y-4">
                              {messages.map((message: any) => (
                                <TradeMessageBubble 
                                  key={message.id}
                                  message={message}
                                  senderName={message.sender_profile?.username || activeChat?.name || 'User'}
                                  onImageLoad={handleScrollToBottom}
                                  currentUserId={currentUserId}
                                />
                              ))}
                              <div ref={scrollRef} className="!mt-0" />
                            </div>
                          ) : (
                            <div className="text-center py-8">
                              <p className="text-gray-500">Trade conversation started!</p>
                              <p className="text-sm text-gray-400 mt-2">Send a message to start the conversation.</p>
                              <div ref={scrollRef} className="!mt-0" />
                            </div>
                          )}
                        </div>
                        
                        <div className="flex-shrink-0 border-t border-gray-200">
                          <MessageInput 
                            onMarkCompleted={() => handleTradeCompleted(activeConversation)}
                            conversationId={activeConversation}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <p className="text-gray-500">Select a conversation to start messaging</p>
                      </div>
                    )}
                  </div>
                ) : currentMobileView === 'details' ? (
                  /* Details Panel - Full width on mobile when showing details */
                  <div className="flex-1 flex flex-col overflow-y-auto bg-white">
                    {selectedPair ? (
                      <TradeDetailsTabs 
                        selectedPair={selectedPair}
                        selectedItem={selectedItem}
                        onSelectItem={handleSelectItem}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full p-4">
                        <p className="text-gray-500 text-center text-sm">
                          Trade details will appear here
                        </p>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Desktop Layout - 2 columns with toggleable right panel */
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left sidebar - Conversations (always visible, narrower) */}
          <div className="w-[340px] border-r border-gray-200 flex flex-col h-full">
          {(conversations.length > 0) ? (
            <div className="flex flex-col h-full">
              <div ref={leftListRef} className="flex-1 overflow-y-auto">
                
                {conversations.map((conversation) => {
                  const exchangePair = exchangePairs.find(pair => pair.partnerId === conversation.id);
                  
                  return (
                    <div 
                      key={conversation.id}
                      data-conv-id={conversation.id}
                      id={`conv-${conversation.id}`}
                      className={`px-3 py-3 border-b border-gray-200 cursor-pointer hover:bg-gray-100 ${activeConversation === conversation.id ? 'bg-trademate-blue/10 shadow-[inset_4px_0_0_0_#1E3A8A]' : ''}`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveConversation(conversation.id);
                        setSelectedItem('item2');
                        setCurrentMobileView('messages'); // Reset to messages view when switching chats
                        
                        const matchingPair = exchangePairs.find(pair => pair.partnerId === conversation.id);
                        if (matchingPair) {
                          handlePairSelect(conversation.id, matchingPair.id);
                        } else {
                          resetSelectedPair();
                        }
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <Avatar className="h-10 w-10 !ring-0 !shadow-none bg-transparent profile-icon-border">
                          {conversation.isSupport && !conversation.otherUserProfile?.avatar_url ? (
                            <AvatarFallback className="bg-trademate-blue text-white font-bold text-xs">SC</AvatarFallback>
                          ) : (
                            <>
                              <AvatarImage 
                                src={conversation.otherUserProfile?.avatar_url || undefined} 
                                alt={`${conversation.name}'s avatar`} 
                                className="object-cover"
                              />
                              <AvatarFallback className="bg-primary text-primary-foreground font-bold">
                                {conversation.name.substring(0, 1).toUpperCase()}
                              </AvatarFallback>
                            </>
                          )}
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-center mb-1.5">
                            <div className="flex items-center gap-1.5">
                              <div className="relative top-3 font-medium truncate text-sm">
                                {conversation.name}
                              </div>
                              {conversation.isSupport && (
                                <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full shrink-0">Support</span>
                              )}
                            </div>
                            <span className="text-xs text-gray-500 flex-shrink-0">{conversation.time}</span>
                          </div>
                          
                          <div className="flex items-center justify-between gap-3">
                            <p className="relative -top-1 text-xs text-gray-600 min-w-0 flex-1 truncate">{conversation.lastMessage || "No messages"}</p>
                            {!conversation.isSupport && exchangePair && (
                              <div className="relative shrink-0 h-12 w-12 mb-1">
  <img src={exchangePair.item2?.image_urls?.[0] || exchangePair.item2?.image_url || exchangePair.item2?.image || "/placeholder.svg"} alt={exchangePair.item2?.name || "Trade item"} className="h-12 w-12 rounded-full object-cover" />
  <img src={exchangePair.item1?.image_urls?.[0] || exchangePair.item1?.image_url || exchangePair.item1?.image || "/placeholder.svg"} alt={exchangePair.item1?.name || "Trade item"} className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full object-cover ring-2 ring-white" />
</div>
                          )}
                            </div>
                        </div>
                      </div>
                    </div>
                  );
              })}
              </div>
            </div>
           ) : (
             <div className="flex items-center justify-center h-full">
               <div className="text-center p-4">
                 <p className="text-gray-500 text-sm">No messages yet</p>
               </div>
             </div>
          )}
        </div>
        
        {/* Right side - Chat and/or Details */}
        {showThreeColumns ? (
          /* Three column layout: Chat + Details side by side */
          <>
            {/* Middle - Chat area */}
            <div className="flex-1 flex flex-col h-full bg-white border-r border-gray-200">
              {activeConversation ? (
                <div className="flex flex-col h-full">
                  <div className="p-4 border-b border-gray-200 bg-white flex-shrink-0">
                    <div className="flex items-center gap-3">
                      {activeChat.isSupport ? (
                        <>
                          <Avatar className="h-10 w-10 !ring-0 !shadow-none bg-transparent profile-icon-border">
                            <AvatarImage src={activeChat.otherUserProfile?.avatar_url || undefined} className="object-cover" />
                            <AvatarFallback className="bg-primary text-primary-foreground font-bold">{(activeChat.otherUserProfile?.username || activeChat.name).substring(0, 1).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <span className="font-semibold">{activeChat.name}</span>
                          <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Support</span>
                        </>
                      ) : (
                        <ProfileHoverCard
                          userId={activeChat.otherUserProfile?.id}
                        >
                          <Link to={`/other-person-profile?userId=${activeChat.otherUserProfile?.id}`} className="focus:outline-hidden focus-visible:outline-hidden">
                            <Avatar className="h-10 w-10 cursor-pointer !ring-0 !shadow-none bg-transparent profile-icon-border">
                              <AvatarImage src={activeChat.otherUserProfile?.avatar_url || undefined} className="object-cover" />
                              <AvatarFallback className="bg-primary text-primary-foreground font-bold">{(activeChat.otherUserProfile?.username || activeChat.name).substring(0, 1).toUpperCase()}</AvatarFallback>
                            </Avatar>
                          </Link>
                          <Link to={`/other-person-profile?userId=${activeChat.otherUserProfile?.id}`} className="font-semibold text-foreground no-underline hover:no-underline focus:outline-hidden focus-visible:outline-hidden">
                            {activeChat.otherUserProfile?.username || activeChat.name}
                          </Link>
                          <Link
                            to={`/other-person-profile?userId=${activeChat.otherUserProfile?.id}`}
                            data-testid="chat-partner-rating"
                            aria-label={`Rating ${partnerRating.toFixed(1)} from ${partnerReviews.length} ${partnerReviews.length === 1 ? 'review' : 'reviews'}`}
                            className="flex items-center gap-1 text-sm text-muted-foreground no-underline hover:no-underline focus:outline-hidden focus-visible:outline-hidden"
                          >
                            <Star size={16} fill="#FFD700" color="#FFD700" className="shrink-0" />
                            {partnerRating.toFixed(1)} ({partnerReviews.length})
                          </Link>
                        </ProfileHoverCard>
                      )}
                    </div>
                  </div>
                  <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 bg-white min-h-0">
                    {messagesLoading ? (
                      <div className="flex justify-center items-center h-full">
                        <div className="animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full"></div>
                      </div>
                    ) : (
                      <div className="flex flex-col space-y-4">
                        {messages
                          .filter((message: any, index: number) => !(index === 0 && message.message?.startsWith("Hi! I'm interested in trading")))
                          .map((message: any) => (
                            <TradeMessageBubble 
                              key={message.id}
                              message={message}
                              senderName={message.sender_profile?.username || activeChat?.name || 'User'}
                              onImageLoad={handleScrollToBottom}
                              currentUserId={currentUserId}
                            />
                          ))}
                        <div ref={scrollRef} className="!mt-0" />
                      </div>
                    )}
                  </div>
                  <div className="flex-shrink-0 border-t border-gray-200">
                    <MessageInput onMarkCompleted={() => handleTradeCompleted(activeConversation)} conversationId={activeConversation} />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-full">
                  <p className="text-gray-500">Select a conversation to start messaging</p>
                </div>
              )}
            </div>
            
            {/* Right - Details panel (always visible in 3-column) */}
            <div className="w-[340px] flex flex-col h-full bg-white overflow-y-auto">
              {activeChat?.isSupport ? (
                <div className="flex items-center justify-center h-full p-4">
                  <div className="text-center">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                      <MessageSquare className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="font-semibold text-lg mb-1">Support Conversation</h3>
                    <p className="text-muted-foreground text-sm">
                      {currentUserEmail === 'nadiachibri@gmail.com' 
                        ? `Messaging ${activeChat.name}` 
                        : 'You are chatting with SwapsCircle Support'}
                    </p>
                  </div>
                </div>
              ) : selectedPair ? (
                <TradeDetailsTabs selectedPair={selectedPair} selectedItem={selectedItem} onSelectItem={handleSelectItem} />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <p className="text-gray-500 text-center text-sm">Select a trade conversation<br />to view details</p>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Two column layout: Combined chat/details with toggle */
          <div className="flex-1 flex flex-col h-full bg-white">
            {activeConversation ? (
              <>
                <div className="p-4 border-b border-gray-200 bg-white flex-shrink-0">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      {activeChat.isSupport ? (
                        <>
                          <Avatar className="h-10 w-10 !ring-0 !shadow-none bg-transparent profile-icon-border">
                            <AvatarImage src={activeChat.otherUserProfile?.avatar_url || undefined} className="object-cover" />
                            <AvatarFallback className="bg-primary text-primary-foreground font-bold">{(activeChat.otherUserProfile?.username || activeChat.name).substring(0, 1).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <span className="font-semibold">{activeChat.name}</span>
                          <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Support</span>
                        </>
                      ) : (
                        <ProfileHoverCard
                          userId={activeChat.otherUserProfile?.id}
                        >
                          <Link to={`/other-person-profile?userId=${activeChat.otherUserProfile?.id}`} className="focus:outline-hidden focus-visible:outline-hidden">
                            <Avatar className="h-10 w-10 cursor-pointer !ring-0 !shadow-none bg-transparent profile-icon-border">
                              <AvatarImage src={activeChat.otherUserProfile?.avatar_url || undefined} className="object-cover" />
                              <AvatarFallback className="bg-primary text-primary-foreground font-bold">{(activeChat.otherUserProfile?.username || activeChat.name).substring(0, 1).toUpperCase()}</AvatarFallback>
                            </Avatar>
                          </Link>
                          <Link to={`/other-person-profile?userId=${activeChat.otherUserProfile?.id}`} className="font-semibold text-foreground no-underline hover:no-underline focus:outline-hidden focus-visible:outline-hidden">
                            {activeChat.otherUserProfile?.username || activeChat.name}
                          </Link>
                          <Link
                            to={`/other-person-profile?userId=${activeChat.otherUserProfile?.id}`}
                            data-testid="chat-partner-rating"
                            aria-label={`Rating ${partnerRating.toFixed(1)} from ${partnerReviews.length} ${partnerReviews.length === 1 ? 'review' : 'reviews'}`}
                            className="flex items-center gap-1 text-sm text-muted-foreground no-underline hover:no-underline focus:outline-hidden focus-visible:outline-hidden"
                          >
                            <Star size={16} fill="#FFD700" color="#FFD700" className="shrink-0" />
                            {partnerRating.toFixed(1)} ({partnerReviews.length})
                          </Link>
                        </ProfileHoverCard>
                      )}
                    </div>
                    {!activeChat.isSupport && (
                      <TradeInfoButton pair={selectedPair} active={currentMobileView === 'details'} onClick={() => setCurrentMobileView(currentMobileView === 'details' ? 'messages' : 'details')} />
                    )}
                  </div>
                </div>
                {currentMobileView === 'messages' ? (
                  <div className="flex-1 flex flex-col min-h-0">
                    <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 bg-white min-h-0">
                      {messagesLoading ? (
                        <div className="flex justify-center items-center h-full">
                          <div className="animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full"></div>
                        </div>
                      ) : (
                        <div className="flex flex-col space-y-4">
                          {messages
                            .filter((message: any, index: number) => !(index === 0 && message.message?.startsWith("Hi! I'm interested in trading")))
                            .map((message: any) => (
                              <TradeMessageBubble key={message.id} message={message} senderName={message.sender_profile?.username || activeChat?.name || 'User'} onImageLoad={handleScrollToBottom} currentUserId={currentUserId} />
                            ))}
                          <div ref={scrollRef} className="!mt-0" />
                        </div>
                      )}
                    </div>
                    <div className="flex-shrink-0 border-t border-gray-200">
                      <MessageInput onMarkCompleted={() => handleTradeCompleted(activeConversation)} conversationId={activeConversation} />
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto bg-white flex justify-center">
                    <div className="w-full max-w-md">
                      {selectedPair ? (
                        <TradeDetailsTabs selectedPair={selectedPair} selectedItem={selectedItem} onSelectItem={handleSelectItem} />
                      ) : (
                        <div className="flex items-center justify-center h-full">
                          <p className="text-gray-500 text-center">Select a trade conversation<br />to view details</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-gray-500">Select a conversation to start messaging</p>
              </div>
            )}
          </div>
        )}
        </div>
      )}
      
    </div>
  );
};

export default Messages;
