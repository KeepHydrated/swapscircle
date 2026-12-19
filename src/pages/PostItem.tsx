import React, { useState, useEffect, useRef, useCallback } from 'react';
import { checkImageOriginality as checkImageOriginalityFn, type ImageOriginalityResult } from "@/lib/checkImageOriginality.functions";
import { Button } from '@/components/ui/button';
import { Save, Check, Loader2, Sparkles, AlertTriangle, AlertCircle } from 'lucide-react';
import { Link } from '@/lib/router-compat';
import { useAuth } from '@/context/AuthContext';
import { postItem, uploadItemImage, createItem } from '@/services/authService';
import { useNavigate, useLocation } from '@/lib/router-compat';
import { toast } from 'sonner';
import { isProfileComplete } from '@/utils/profileUtils';
import { supabase } from '@/integrations/supabase/client';
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle 
} from '@/components/ui/alert-dialog';

// Import our new components
import ItemOfferingForm from '@/components/postItem/ItemOfferingForm';
import PreferencesForm, { SavedPreference } from '@/components/postItem/PreferencesForm';
import SavePreferenceDialog from '@/components/postItem/SavePreferenceDialog';
import SavedPreferencesList from '@/components/postItem/SavedPreferencesList';
import LoadPreferencesDialog from '@/components/postItem/LoadPreferencesDialog';

// PostItem component with navigation confirmation

const isImageOriginalityResult = (value: unknown): value is ImageOriginalityResult =>
  typeof value === 'object' && value !== null && 'isOriginal' in value;


const PostItem: React.FC = () => {
  console.log('🔥🔥🔥 PostItem CACHE BUSTER v3.0 - NO useBlocker - BUILD TIME:', new Date().toISOString());
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  // Item offering form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [category, setCategory] = useState<string>("");
  const [subcategory, setSubcategory] = useState<string>("");
  const [condition, setCondition] = useState<string>("");
  const [priceRange, setPriceRange] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const isUnmountingRef = useRef(false);
  const formDataRef = useRef<{ title: string; description: string; category: string; lookingForText: string; user: typeof user }>({ title: '', description: '', category: '', lookingForText: '', user: null });
  
  // Preferences form state
  const [lookingForText, setLookingForText] = useState<string>("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<Record<string, string[]>>({});
  const [selectedPriceRanges, setSelectedPriceRanges] = useState<string[]>([]);
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  
  // Dialog state
  const [preferenceName, setPreferenceName] = useState<string>("");
  const [saveDialogOpen, setSaveDialogOpen] = useState<boolean>(false);
  const [loadDialogOpen, setLoadDialogOpen] = useState<boolean>(false);
  const [savedPreferences, setSavedPreferences] = useState<SavedPreference[]>([]);
  const [showExitConfirmation, setShowExitConfirmation] = useState<boolean>(false);
  const [pendingNavigation, setPendingNavigation] = useState<(() => void) | null>(null);
  const [showImageWarning, setShowImageWarning] = useState<boolean>(false);
  const [imageWarningMessage, setImageWarningMessage] = useState<string>('');
  const [proceedWithSubmit, setProceedWithSubmit] = useState<boolean>(false);

  // Check if profile is complete before allowing posting
  useEffect(() => {
    if (user && !isProfileComplete(user)) {
      toast.error('Please complete your profile (username required) before posting items.');
      navigate('/settings');
      return;
    }
  }, [user, navigate]);

  // Load saved preferences from localStorage on component mount
  useEffect(() => {
    const savedPrefs = localStorage.getItem('tradeMatePreferences');
    if (savedPrefs) {
      setSavedPreferences(JSON.parse(savedPrefs));
    }
  }, []);

  // Check if user has unsaved content
  const hasUnsavedContent = useCallback(() => {
    return title.trim() || description.trim() || category || lookingForText.trim() || 
           selectedCategories.length > 0 || selectedConditions.length > 0 || 
           Object.keys(selectedSubcategories).length > 0 || selectedPriceRanges.length > 0;
  }, [title, description, category, lookingForText, selectedCategories, selectedConditions, selectedSubcategories, selectedPriceRanges]);

  // Custom navigation interception for Link clicks and programmatic navigation
  useEffect(() => {
    const handleLinkClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const link = target.closest('a');
      
      if (link && hasUnsavedContent()) {
        // Check if it's an internal navigation link (not external)
        const href = link.getAttribute('href');
        if (href && href.startsWith('/') && !href.startsWith('//')) {
          event.preventDefault();
          setShowExitConfirmation(true);
          setPendingNavigation(() => () => {
            navigate(href);
          });
        }
      }
    };

    // Also handle back button navigation
    const handlePopState = (event: PopStateEvent) => {
      if (hasUnsavedContent()) {
        event.preventDefault();
        setShowExitConfirmation(true);
        setPendingNavigation(() => () => {
          window.history.back();
        });
        // Push current state back to prevent navigation
        window.history.pushState(null, '', window.location.href);
      }
    };

    document.addEventListener('click', handleLinkClick);
    window.addEventListener('popstate', handlePopState);
    
    // Push state to catch back button
    window.history.pushState(null, '', window.location.href);

    return () => {
      document.removeEventListener('click', handleLinkClick);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [hasUnsavedContent, navigate]);

  // Auto-save draft functionality when leaving the page (browser close/refresh)
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedContent() && user) {
        event.preventDefault();
        event.returnValue = "You have unsaved changes. Are you sure you want to leave?";
        saveDraftToDatabase();
        return event.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasUnsavedContent, user]);

  // Update form data ref whenever values change
  useEffect(() => {
    formDataRef.current = { title, description, category, lookingForText, user };
  }, [title, description, category, lookingForText, user]);

  // Save draft when navigating away (component unmount) - no dependencies!
  useEffect(() => {
    return () => {
      // Use ref values to avoid stale closure
      const { title: currentTitle, description: currentDescription, category: currentCategory, lookingForText: currentLookingForText, user: currentUser } = formDataRef.current;
      const hasContent = currentTitle.trim() || currentDescription.trim() || currentCategory || currentLookingForText.trim();
      
      // Only save draft if there's content, user exists, AND we're not in the middle of submitting
      // This prevents the draft message from appearing after successful item publication
      if (hasContent && currentUser && !isSubmitting) {
        saveDraftToDatabase();
      }
    };
  }, [isSubmitting]); // Add isSubmitting as dependency since we reference it


  // Save draft to database
  const saveDraftToDatabase = async () => {
    if (!user) return;

    // Only save if there's meaningful content
    const hasContent = title.trim() || description.trim() || category || lookingForText.trim();
    if (!hasContent) return;

    try {
      const tags = subcategory ? [subcategory] : [];
      
      const draftData = {
        name: title || 'Untitled Draft',
        description,
        category,
        condition,
        tags,
        looking_for_categories: selectedCategories,
        looking_for_conditions: selectedConditions,
        looking_for_description: lookingForText,
        price_range_min: priceRange ? parseFloat(priceRange.split('-')[0] ?? '') : undefined,
        price_range_max: priceRange ? parseFloat(priceRange.split('-')[1] ?? '') : undefined,
        status: 'draft' as const
      };

      if (draftId) {
        // Update existing draft silently
        const { updateItem } = await import('@/services/authService');
        await updateItem(draftId, draftData);
      } else {
        // Create new draft silently
        const newDraftId = await createItem(draftData, true);
        if (newDraftId) {
          setDraftId(newDraftId);
          setHasDraft(true);
        }
      }
    } catch (error) {
      console.error('Error saving draft:', error);
    }
  };

  // Clear draft when item is successfully posted
  const clearDraft = () => {
    setHasDraft(false);
    setDraftId(null);
  };

  // Handle exit confirmation dialog
  const handleExitWithoutSaving = () => {
    setShowExitConfirmation(false);
    if (pendingNavigation) {
      pendingNavigation();
      setPendingNavigation(null);
    }
  };

  const handleSaveAndExit = async () => {
    setShowExitConfirmation(false);
    try {
      await saveDraftToDatabase();
      if (pendingNavigation) {
        pendingNavigation();
        setPendingNavigation(null);
      }
    } catch (error) {
      console.error('Error saving draft:', error);
      toast.error('Error saving draft');
    }
  };

  const handleCancelExit = () => {
    setShowExitConfirmation(false);
    setPendingNavigation(null);
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setImages([]);
    setCategory("");
    setSubcategory("");
    setCondition("");
    setPriceRange("");
    clearDraft(); // Clear the saved draft when resetting
    // We're not resetting the "What You're Looking For" section by default
  };

  const clearPreferences = () => {
    setLookingForText("");
    setSelectedCategories([]);
    setSelectedSubcategories({});
    setSelectedPriceRanges([]);
    setSelectedConditions([]);
  };

  // Save current preferences
  const savePreferences = () => {
    if (!preferenceName.trim()) {
      toast.error("Please enter a name for your preferences");
      return;
    }

    const newPreference: SavedPreference = {
      id: Date.now().toString(),
      name: preferenceName,
      lookingFor: lookingForText,
      selectedCategories,
      selectedSubcategories,
      selectedPriceRanges,
      selectedConditions
    };

    const updatedPreferences = [...savedPreferences, newPreference];
    setSavedPreferences(updatedPreferences);
    localStorage.setItem('tradeMatePreferences', JSON.stringify(updatedPreferences));
    
    toast.success("Your preferences have been saved");
    
    setSaveDialogOpen(false);
    setPreferenceName("");
  };

  // Apply a saved preference
  const applyPreference = (preference: SavedPreference) => {
    setLookingForText(preference.lookingFor);
    setSelectedCategories(preference.selectedCategories);
    setSelectedSubcategories(preference.selectedSubcategories);
    setSelectedPriceRanges(preference.selectedPriceRanges);
    setSelectedConditions(preference.selectedConditions);
    
    toast.success(`"${preference.name}" has been applied to your search`);
  };

  // Delete a saved preference
  const deletePreference = (id: string) => {
    const updatedPreferences = savedPreferences.filter(pref => pref.id !== id);
    setSavedPreferences(updatedPreferences);
    localStorage.setItem('tradeMatePreferences', JSON.stringify(updatedPreferences));
    
    toast.success("Preference has been removed");
  };

  // Check image originality before posting
  const checkImageOriginality = async (file: File): Promise<{ isOriginal: boolean; warning?: string | null | undefined }> => {
    try {
      console.log('🔍 Checking image originality before posting');
      
      // Upload image temporarily to check it
      const fileExt = file.name.split('.').pop();
      const fileName = `temp-check-${Math.random()}.${fileExt}`;
      // Each person's temporary copy lives in their own folder, so nobody else can add or remove it.
      const { data: sessionData } = await supabase.auth.getSession();
      const uploaderId = sessionData.session?.user.id;
      if (!uploaderId) return { isOriginal: true };
      const filePath = `temp/${uploaderId}/${fileName}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('items')
        .upload(filePath, file);

      if (uploadError) {
        console.error('❌ Upload error:', uploadError);
        return { isOriginal: true }; // Fail open
      }

      const { data: urlData } = supabase.storage
        .from('items')
        .getPublicUrl(filePath);

      console.log('🚀 Calling edge function with URL:', urlData.publicUrl);

      // Call edge function to check image
      const { data, error } = await checkImageOriginalityFn({ data: { imageUrl: urlData.publicUrl } })
        .then((result) => ({ data: result, error: null as unknown }))
        .catch((err: unknown) => ({ data: null, error: err }));

      // Clean up temp file
      await supabase.storage.from('items').remove([filePath]);

      if (error) {
        console.error('❌ Edge function error:', error);
        return { isOriginal: true }; // Fail open
      }

      console.log('✅ Image check result:', data);
      return isImageOriginalityResult(data) ? data : { isOriginal: true };
    } catch (error) {
      console.error('❌ Error checking image:', error);
      return { isOriginal: true }; // Fail open
    }
  };


  const handleSubmit = async () => {
    // If we're waiting for user confirmation about image, don't proceed
    if (showImageWarning && !proceedWithSubmit) {
      return;
    }

    // Validation - all fields are now mandatory
    if (!title.trim()) {
      toast.error('Please enter a title for your item');
      return;
    }

    if (!description.trim()) {
      toast.error('Please enter a description for your item');
      return;
    }

    if (images.length === 0) {
      toast.error('Please add at least one image of your item');
      return;
    }

    if (!category) {
      toast.error('Please select a category for your item');
      return;
    }

    // Check if subcategory is required for the selected category
    const categories = {
      "Electronics": ["Cameras", "Computers", "Audio Equipment", "TVs", "Gaming Consoles", "Other Electronics"],
      "Home & Garden": ["Power Tools", "Furniture", "Party Supplies", "Kitchen Appliances", "Gardening Equipment", "Other Home Items"],
      "Sports & Outdoors": ["Camping Gear", "Bikes", "Winter Sports", "Water Sports", "Fitness Equipment", "Other Sports Gear"],
      "Clothing": ["Formal Wear", "Costumes", "Accessories", "Designer Items", "Special Occasion", "Other Clothing"],
      "Business": ["Office Equipment", "Event Spaces", "Projectors", "Conference Equipment", "Other Business Items"],
      "Entertainment": ["Musical Instruments", "Party Equipment", "Board Games", "Video Games", "Other Entertainment Items"],
      "Collectibles": ["Trading Cards", "Toys", "Vintage Items", "Memorabilia", "Comics", "Stamps", "Coins", "Vinyl Records", "Antiques", "Other Collectibles"],
      "Books & Media": ["Books", "Movies", "Music", "Magazines", "Other Media"],
      "Tools & Equipment": ["Power Tools", "Hand Tools", "Construction Equipment", "Workshop Tools", "Other Tools"],
      "Vehicles": ["Cars", "Motorcycles", "Bicycles", "Scooters", "Other Vehicles"],
      "Furniture": ["Living Room", "Bedroom", "Dining Room", "Office", "Outdoor", "Other Furniture"],
      "Food": ["Beverages", "Snacks", "Specialty Foods", "Baking Supplies", "Condiments", "Health Foods", "International Foods", "Other Food Items"],
      "Other": ["Miscellaneous"]
    };
    
    const hasSubcategories = categories[category as keyof typeof categories]?.length > 0;
    if (hasSubcategories && !subcategory) {
      toast.error('Please select a subcategory for your item');
      return;
    }

    if (!condition) {
      toast.error('Please select the condition of your item');
      return;
    }

    if (!priceRange) {
      toast.error('Please select a price range for your item');
      return;
    }

    // Validation for preferences (right column) - all fields are now mandatory

    if (selectedCategories.length === 0) {
      toast.error('Please select at least one category you\'re looking for');
      return;
    }

    // Require at least one subcategory across the selected categories
    const totalSelectedSubcategories = Object.values(selectedSubcategories || {}).reduce(
      (sum, arr) => sum + ((arr as string[] | undefined)?.length || 0),
      0
    );
    if (totalSelectedSubcategories === 0) {
      toast.error("Please select at least one subcategory you're looking for");
      return;
    }

    if (selectedConditions.length === 0) {
      toast.error('Please select at least one condition you\'re looking for');
      return;
    }

    if (selectedPriceRanges.length === 0) {
      toast.error('Please select at least one price range you\'re looking for');
      return;
    }

    // Check image originality before proceeding (unless user already confirmed)
    const firstImage = images[0];
    if (!proceedWithSubmit && firstImage) {
      toast.info('Checking image originality...');
      const checkResult = await checkImageOriginality(firstImage);
      
      if (!checkResult.isOriginal) {
        setImageWarningMessage(checkResult.warning || 'This image appears on multiple websites. Please ensure you own the rights to this photo.');
        setShowImageWarning(true);
        return; // Stop here and wait for user decision
      }
    }

    setIsSubmitting(true);
    
    try {
      let imageUrl = null;
      
      // Upload the first image if available
      if (images.length > 0 && images[0]) {
        imageUrl = await uploadItemImage(images[0]);
      }
      
      // Create item tags from subcategory if selected
      const tags = subcategory ? [subcategory] : [];
      
      console.log('Creating item with subcategory:', subcategory, 'tags:', tags);
      
      // Post the item to Supabase with preferences
      const newItem = await postItem({
        name: title,
        description,
        image_url: imageUrl || undefined,
        category,
        condition,
        tags,
        lookingForCategories: selectedCategories,
        lookingForConditions: selectedConditions,
        lookingForDescription: lookingForText,
        priceRangeMin: priceRange ? parseFloat(priceRange.split('-')[0] ?? '') : undefined,
        priceRangeMax: priceRange ? parseFloat(priceRange.split('-')[1] ?? '') : undefined,
        lookingForPriceRanges: selectedPriceRanges,
      });
      
      if (newItem) {
        clearDraft(); // Clear the saved draft on successful submission
        toast.success('Your item has been posted successfully!');
        // Navigate to home page after successful submission
        navigate('/');
      }
    } catch (error) {
      console.error('Error posting item:', error);
      toast.error('There was an error posting your item. Please try again.');
    } finally {
      setIsSubmitting(false);
      setProceedWithSubmit(false); // Reset for next submission
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 pt-16">
      <div className="flex-1 p-6 md:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto">
          {/* What You're Offering Column */}
          <div className="space-y-6">
            <div className="mb-6">
              <h2 className="text-3xl font-bold text-gray-900">What You're Offering</h2>
              <p className="text-gray-500 text-lg mt-1">Tell us about the item you want to trade</p>
              <p className="text-sm text-gray-500 mt-1">Please review our <Link to="/posting-rules" className="underline underline-offset-2">Posting Rules</Link> before posting.</p>
            </div>
            <ItemOfferingForm
              title={title}
              setTitle={setTitle}
              description={description}
              setDescription={setDescription}
              images={images}
              setImages={setImages}
              category={category}
              setCategory={setCategory}
              subcategory={subcategory}
              setSubcategory={setSubcategory}
              condition={condition}
              setCondition={setCondition}
              priceRange={priceRange}
              setPriceRange={setPriceRange}
            />
          </div>
          
          {/* What You're Looking For Column */}
          <div className="space-y-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-3xl font-bold text-gray-900">What You're Looking For</h2>
                <p className="text-gray-500 text-lg mt-1">Describe what you'd like to receive in return</p>
              </div>
              
              {/* Load Saved Preferences Button - moved to top right */}
              {savedPreferences.length > 0 && (
                <Button 
                  onClick={() => setLoadDialogOpen(true)}
                  variant="outline"
                  className="bg-white shadow-xs hover:shadow-md border-2 border-gray-200 text-gray-700 hover:bg-gray-50 transition-all duration-200"
                >
                  Load Saved Preferences
                </Button>
              )}
            </div>
            
            {/* Saved preferences list - removed from inline display */}
            
            {/* Preferences form */}
            <PreferencesForm 
              lookingForText={lookingForText}
              setLookingForText={setLookingForText}
              selectedCategories={selectedCategories}
              setSelectedCategories={setSelectedCategories}
              selectedSubcategories={selectedSubcategories}
              setSelectedSubcategories={setSelectedSubcategories}
              selectedPriceRanges={selectedPriceRanges}
              setSelectedPriceRanges={setSelectedPriceRanges}
              selectedConditions={selectedConditions}
              setSelectedConditions={setSelectedConditions}
            />
            
            {/* Save Preferences Button - moved to bottom of right column */}
            <div className="pt-6">
              <Button
                variant="outline"
                className="w-full flex items-center justify-center bg-white hover:bg-gray-50 text-gray-700 border-2 border-gray-300 px-8 py-3 text-lg font-medium shadow-xs hover:shadow-md transition-all duration-200"
                onClick={() => setSaveDialogOpen(true)}
              >
                <Save className="mr-2 h-5 w-5" />
                Save Preferences
              </Button>
            </div>
          </div>
        </div>
        
        {/* Action Buttons */}
        <div className="flex justify-center mt-12 max-w-7xl mx-auto">
          <div className="flex flex-col items-center space-y-3">
            {hasDraft && (
              <div className="flex items-center text-sm text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
                <Save className="mr-1 h-4 w-4" />
                Draft auto-saved
              </div>
            )}
            <div className="flex items-center space-x-4">
              <Button
                onClick={async () => {
                  if (draftId) {
                    // Update existing draft without showing "Item updated successfully" toast
                    const { supabase } = await import('@/integrations/supabase/client');
                    
                    const draftData = {
                      name: title || 'Untitled Draft',
                      description,
                      category,
                      condition,
                      tags: subcategory ? [subcategory] : [],
                      looking_for_categories: selectedCategories,
                      looking_for_conditions: selectedConditions,
                      looking_for_description: lookingForText,
                      ...(priceRange ? {
                        price_range_min: parseFloat(priceRange.split('-')[0] ?? ''),
                        price_range_max: parseFloat(priceRange.split('-')[1] ?? ''),
                      } : {}),
                      status: 'draft' as const,
                      updated_at: new Date().toISOString()
                    };
                    
                    const { error } = await supabase
                      .from('items')
                      .update(draftData)
                      .eq('id', draftId)
                      .eq('user_id', user?.id ?? '');
                    
                    if (error) {
                      toast.error('Error saving draft');
                    }
                  } else {
                    // Create new draft
                    await saveDraftToDatabase();
                  }
                  navigate('/');
                }}
                variant="outline"
                className="border-gray-300 text-gray-700 hover:bg-gray-50 px-8 py-3 text-lg font-medium"
              >
                <Save className="mr-2 h-5 w-5" />
                Save Draft
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="bg-trademate-blue hover:bg-trademate-blue/90 text-white px-12 py-3 text-lg font-medium shadow-lg hover:shadow-xl transition-all duration-200"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Creating Your Listing...
                  </>
                ) : (
                  <>
                    <Check className="mr-2 h-5 w-5" />
                    Create Trade Listing
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <SavePreferenceDialog 
        open={saveDialogOpen}
        onOpenChange={setSaveDialogOpen}
        preferenceName={preferenceName}
        setPreferenceName={setPreferenceName}
        onSave={savePreferences}
      />

      <LoadPreferencesDialog
        open={loadDialogOpen}
        onOpenChange={setLoadDialogOpen}
        preferences={savedPreferences}
        onApply={applyPreference}
        onDelete={deletePreference}
      />

      {/* Exit Confirmation Dialog */}
      <AlertDialog open={showExitConfirmation} onOpenChange={setShowExitConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center">
              <AlertTriangle className="mr-2 h-5 w-5 text-amber-500" />
              Unsaved Changes
            </AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved changes to your item listing. What would you like to do?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel onClick={handleCancelExit} className="w-full sm:w-auto">
              Stay Here
            </AlertDialogCancel>
            <Button 
              onClick={handleExitWithoutSaving}
              variant="outline"
              className="w-full sm:w-auto border-red-300 text-red-600 hover:bg-red-50"
            >
              Leave Without Saving
            </Button>
            <AlertDialogAction 
              onClick={handleSaveAndExit}
              className="w-full sm:w-auto bg-trademate-blue hover:bg-trademate-blue/90"
            >
              <Save className="mr-2 h-4 w-4" />
              Save & Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Image Warning Dialog */}
      <AlertDialog open={showImageWarning} onOpenChange={setShowImageWarning}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-500" />
              Possible Non-Original Image Detected
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p className="text-base">{imageWarningMessage}</p>
              <p className="text-sm text-muted-foreground">
                Using images you don't own may violate our terms of service and could result in your item being removed.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setShowImageWarning(false);
              setProceedWithSubmit(false);
            }}>
              Cancel Posting
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              setShowImageWarning(false);
              setProceedWithSubmit(true);
              // Trigger submit again now that user confirmed
              setTimeout(() => handleSubmit(), 100);
            }}>
              I Own This Image - Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
};

export default PostItem;
