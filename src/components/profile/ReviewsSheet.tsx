import type { ComponentProps } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import ReviewsTab from '@/components/profile/ReviewsTab';

interface ReviewsSheetProps {
  open: boolean;
  onClose: () => void;
  reviews: ComponentProps<typeof ReviewsTab>['reviews'];
}

// A person's reviews in a side panel over their profile, opened from the rating beside their name.
const ReviewsSheet = ({ open, onClose, reviews }: ReviewsSheetProps) => (
  <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
    <SheetContent
      side="right"
      overlayClassName="z-[10000]"
      className="z-[10000] flex w-full flex-col overflow-hidden bg-background px-0 pb-0 sm:max-w-[400px]"
    >
      <SheetTitle className="px-6">Reviews ({reviews.length})</SheetTitle>
      <SheetDescription className="sr-only">Reviews this person received from completed trades</SheetDescription>
      <div className="mt-4 flex-1 overflow-y-auto px-6 pb-6" data-testid="reviews-list">
        <ReviewsTab reviews={reviews} plain />
      </div>
    </SheetContent>
  </Sheet>
);

export default ReviewsSheet;
