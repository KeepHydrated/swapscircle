import { supabase } from '@/integrations/supabase/client';

export interface Review {
  id: string;
  trade_conversation_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment?: string;
  created_at: string;
}

export const createReview = async (
  tradeConversationId: string,
  revieweeId: string,
  rating: number,
  comment?: string
) => {
  try {
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.user) {
      throw new Error('Not authenticated');
    }

    const { data, error } = await supabase
      .from('reviews')
      .insert({
        user_id: session.session.user.id,
        reviewer_id: session.session.user.id,
        reviewee_id: revieweeId,
        trade_conversation_id: tradeConversationId,
        rating,
        comment: comment ?? ''
      })
      .select('*')
      .single();

    if (error) {
      console.error('Error creating review:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error creating review:', error);
    throw error;
  }
};

export const getReviewsForTrade = async (tradeConversationId: string) => {
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .eq('trade_conversation_id', tradeConversationId);

    if (error) {
      console.error('Error fetching reviews:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error fetching reviews:', error);
    return [];
  }
};

// A finished trade can be reviewed once by each person in it, with no deadline.
export const canLeaveReview = (t: { status: string | null; alreadyReviewed: boolean; isParticipant: boolean }) =>
  t.status === 'completed' && !t.alreadyReviewed && t.isParticipant;

export const checkReviewEligibility = async (tradeConversationId: string) => {
  try {
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.user) {
      return { canReview: false };
    }

    const { data: trade, error } = await supabase
      .from('trade_conversations')
      .select('status, completed_at, requester_id, owner_id')
      .eq('id', tradeConversationId)
      .single();

    if (error || !trade) {
      return { canReview: false };
    }

    if (trade.status !== 'completed') {
      return { canReview: false };
    }

    // Check if user already reviewed
    const { data: existingReview } = await supabase
      .from('reviews')
      .select('id')
      .eq('trade_conversation_id', tradeConversationId)
      .eq('reviewer_id', session.session.user.id)
      .maybeSingle();

    const canReview = canLeaveReview({
      status: trade.status,
      alreadyReviewed: !!existingReview,
      isParticipant: trade.requester_id === session.session.user.id || trade.owner_id === session.session.user.id,
    });

    return { canReview };
  } catch (error) {
    console.error('Error checking review eligibility:', error);
    return { canReview: false };
  }
};