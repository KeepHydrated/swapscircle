import { singleFlight } from "@/lib/single-flight";
import React, { useState, useEffect, useRef } from 'react';
import { checkImageOriginality as checkImageOriginalityFn } from "@/lib/checkImageOriginality.functions";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { useNavigate, useParams, Link } from '@/lib/router-compat';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, X, AlertCircle, ArrowLeft } from 'lucide-react';

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import PostingRulesContent from '@/components/PostingRulesContent';
import { useBlocker } from '@tanstack/react-router';
import { canSaveAsDraft, draftOffered, hasUnsavedChanges, itemFormSnapshot } from '@/lib/item-form-leave';
const PostItemNew: React.FC = () => {
  const {
    user
  } = useAuth();
  const navigate = useNavigate();
  const {
    itemId
  } = useParams<{
    itemId: string;
  }>();

  // Determine if we're editing or creating
  const isEditing = !!itemId;

  // Loading and existing data state
  const [loading, setLoading] = useState(isEditing);
  const [existingImageUrls, setExistingImageUrls] = useState<string[]>([]);

  // Simple form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    subcategory: '',
    condition: '',
    priceRange: '',
    lookingForDescription: '',
    lookingForCategories: [] as string[],
    lookingForSubcategories: {} as Record<string, string[]>,
    lookingForConditions: [] as string[],
    lookingForPriceRanges: [] as string[]
  });
  const [images, setImages] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  // Whether the item being edited is still a draft (null for a new item or before it loads).
  const [itemStatus, setItemStatus] = useState<string | null>(null);
  // What the form looked like when it was opened or loaded; leaving asks first once it differs.
  const savedSnapshot = useRef<string | null>(isEditing ? null : itemFormSnapshot(formData, [], 0));
  // Set once the work is saved (or the person chose to leave) so the leave question is not asked again.
  const leaving = useRef(false);
  const [showImageWarning, setShowImageWarning] = useState(false);
  const [imageWarningMessage, setImageWarningMessage] = useState('');
  const [proceedWithSubmit, setProceedWithSubmit] = useState(false);

  // Categories
  const categories = {
    "Electronics": ["Cameras", "Computers", "Audio Equipment", "TVs", "Gaming Consoles", "Mobile Devices", "Other Electronics"],
    "Home & Garden": ["Power Tools", "Furniture", "Party Supplies", "Kitchen Appliances", "Gardening Equipment", "Home Decor", "Other Home Items"],
    "Sports & Outdoors": ["Camping Gear", "Bikes", "Winter Sports", "Water Sports", "Fitness Equipment", "Team Sports", "Other Sports Gear"],
    "Clothing": ["Formal Wear", "Costumes", "Accessories", "Designer Items", "Special Occasion", "Casual Wear", "Other Clothing"],
    "Business": ["Office Equipment", "Event Spaces", "Projectors", "Conference Equipment", "Office Furniture", "Business Services", "Other Business Items"],
    "Entertainment": ["Musical Instruments", "Party Equipment", "Board Games", "Video Games", "Movies & Music", "Books", "Other Entertainment Items"],
    "Collectibles": ["Trading Cards", "Toys", "Vintage Items", "Memorabilia", "Comics", "Stamps", "Coins", "Vinyl Records", "Antiques", "Other Collectibles"],
    "Books & Media": ["Books", "Movies", "Music", "Magazines", "E-books", "Audiobooks", "Other Media"],
    "Tools & Equipment": ["Power Tools", "Hand Tools", "Construction Equipment", "Workshop Tools", "Measuring Tools", "Safety Equipment", "Other Tools"],
    "Food": ["Beverages", "Snacks", "Specialty Foods", "Baking Supplies", "Condiments", "Health Foods", "International Foods", "Other Food Items"]
  };
  const conditions = ["New", "Like New", "Good", "Fair", "Poor"];
  const priceRanges = ["0-50", "50-100", "100-250", "250-500", "500+"];

  // Load existing item data if editing
  useEffect(() => {
    const loadItemData = async () => {
      if (!isEditing || !itemId) return;
      setLoading(true);
      try {
        console.log('📝 Loading item for editing:', itemId);
        const {
          data,
          error
        } = await supabase.from('items').select('*').eq('id', itemId).eq('user_id', user!.id) // Ensure user owns this item
        .single();
        if (error) {
          console.error('❌ Failed to load item:', error);
          toast.error('Failed to load item data');
          navigate('/home');
          return;
        }
        console.log('✅ Loaded item data:', data);
        console.log('🔍 Looking for categories:', data.looking_for_categories);
        console.log('🔍 Looking for conditions:', data.looking_for_conditions);
        console.log('🔍 Looking for price ranges:', data.looking_for_price_ranges);
        console.log('🔍 Looking for description:', data.looking_for_description);

        // Parse subcategories from stored tags
        const storedTags = data.tags || [];
        const lookingForCategories = data.looking_for_categories || [];
        const parsedSubcategories: Record<string, string[]> = {};

        // For each "looking for" category, find which stored tags are subcategories of that category
        lookingForCategories.forEach(category => {
          if (categories[category as keyof typeof categories]) {
            const categorySubcategories = categories[category as keyof typeof categories];
            const matchingSubcategories = storedTags.filter(tag => categorySubcategories.includes(tag));
            if (matchingSubcategories.length > 0) {
              parsedSubcategories[category] = matchingSubcategories;
            }
          }
        });

        // Populate form with existing data
        const loaded = {
          title: data.name || '',
          description: data.description || '',
          category: data.category || '',
          subcategory: data.tags?.[0] || '',
          // First tag as subcategory
          condition: data.condition || '',
          priceRange: data.price_range_min == null ? '' : data.price_range_max == null ? `${data.price_range_min}+` : `${data.price_range_min}-${data.price_range_max}`,
          lookingForDescription: data.looking_for_description || '',
          lookingForCategories: lookingForCategories,
          lookingForSubcategories: parsedSubcategories,
          lookingForConditions: data.looking_for_conditions || [],
          lookingForPriceRanges: data.looking_for_price_ranges || []
        };
        setFormData(loaded);
        setItemStatus(data.status ?? null);
        savedSnapshot.current = itemFormSnapshot(loaded, data.image_urls || [], 0);
        setExistingImageUrls(data.image_urls || []);
      } catch (error) {
        console.error('❌ Error loading item:', error);
        toast.error('Failed to load item data');
        navigate('/home');
      } finally {
        setLoading(false);
      }
    };
    if (user) {
      loadItemData();
    }
  }, [isEditing, itemId, user, navigate]);
  const handleInputChange = (field: string, value: string) => {
    console.log(`🔍 Field ${field} changed to:`, value);
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    // Reset subcategory if category changes
    if (field === 'category') {
      setFormData(prev => ({
        ...prev,
        subcategory: ''
      }));
    }
  };
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    console.log('📸 File input triggered');
    if (e.target.files && e.target.files.length > 0) {
      const newImages = Array.from(e.target.files);
      console.log('📸 Files selected:', newImages.length, newImages.map(f => f.name));
      setImages(prev => {
        const updated = [...prev, ...newImages];
        console.log('📸 Total images after upload:', updated.length);
        return updated;
      });
    } else {
      console.log('❌ No files selected');
    }
  };
  const removeImage = (indexToRemove: number) => {
    setImages(prev => prev.filter((_, index) => index !== indexToRemove));
    console.log('🗑️ Image removed at index:', indexToRemove);
  };
  const handleImageClick = () => {
    console.log('🖱️ Upload area clicked');
    const fileInput = document.getElementById('image-upload') as HTMLInputElement;
    if (fileInput) {
      fileInput.click();
      console.log('🖱️ File input triggered');
    } else {
      console.error('❌ File input not found');
    }
  };
  const handleArrayToggle = (field: string, value: string) => {
    setFormData(prev => {
      const currentArray = prev[field as keyof typeof prev] as string[];
      const newArray = currentArray.includes(value) ? currentArray.filter(item => item !== value) : [...currentArray, value];

      // If removing a category, also remove its subcategories
      if (field === 'lookingForCategories' && currentArray.includes(value)) {
        const newSubcategories = {
          ...prev.lookingForSubcategories
        };
        delete newSubcategories[value];
        return {
          ...prev,
          [field]: newArray,
          lookingForSubcategories: newSubcategories
        };
      }
      return {
        ...prev,
        [field]: newArray
      };
    });
    console.log(`🔍 Array field ${field} toggled:`, value);
  };
  const handleSubcategoryToggle = (category: string, subcategory: string) => {
    setFormData(prev => {
      const currentSubs = prev.lookingForSubcategories[category] || [];
      const newSubs = currentSubs.includes(subcategory) ? currentSubs.filter(sub => sub !== subcategory) : [...currentSubs, subcategory];
      return {
        ...prev,
        lookingForSubcategories: {
          ...prev.lookingForSubcategories,
          [category]: newSubs
        }
      };
    });
    console.log(`🔍 Subcategory ${subcategory} toggled for ${category}`);
  };
  const removeExistingImage = (urlToRemove: string) => {
    setExistingImageUrls(prev => prev.filter(url => url !== urlToRemove));
    console.log('🗑️ Existing image removed:', urlToRemove);
  };
  const uploadImages = async (): Promise<string[]> => {
    const uploadPromises = images.map(async (image, index) => {
      const fileExt = image.name.split('.').pop();
      const fileName = `${user!.id}/${Date.now()}_${index}.${fileExt}`;
      console.log('📸 Uploading image:', fileName);
      const {
        data,
        error
      } = await supabase.storage.from('item-images').upload(fileName, image);
      if (error) {
        console.error('❌ Upload error:', error);
        throw new Error(`Failed to upload ${image.name}: ${error.message}`);
      }

      // Get public URL
      const {
        data: urlData
      } = supabase.storage.from('item-images').getPublicUrl(fileName);
      console.log('✅ Image uploaded:', urlData.publicUrl);
      return urlData.publicUrl;
    });
    return Promise.all(uploadPromises);
  };

  // Check image originality before posting
  const checkImageOriginality = async (file: File): Promise<{
    isOriginal: boolean;
    warning?: string | null | undefined;
  }> => {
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
      const {
        data: uploadData,
        error: uploadError
      } = await supabase.storage.from('items').upload(filePath, file);
      if (uploadError) {
        console.error('❌ Upload error:', uploadError);
        return {
          isOriginal: true
        }; // Fail open
      }
      const {
        data: urlData
      } = supabase.storage.from('items').getPublicUrl(filePath);
      console.log('🚀 Calling edge function with URL:', urlData.publicUrl);

      // Call edge function to check image
      const { data, error } = await checkImageOriginalityFn({ data: { imageUrl: urlData.publicUrl } })
        .then((result) => ({ data: result, error: null as unknown }))
        .catch((err: unknown) => ({ data: null, error: err }));

      // Clean up temp file
      await supabase.storage.from('items').remove([filePath]);
      if (error) {
        console.error('❌ Edge function error:', error);
        return {
          isOriginal: true
        }; // Fail open
      }
      console.log('✅ Image check result:', data);
      return data ?? { isOriginal: true };
    } catch (error) {
      console.error('❌ Error checking image:', error);
      return {
        isOriginal: true
      }; // Fail open
    }
  };
  const runSubmit = async () => {
    // If we're waiting for user confirmation about image, don't proceed
    if (showImageWarning && !proceedWithSubmit) {
      return;
    }
    console.log(isEditing ? '✏️ EDIT CLICKED!' : '🚀 SUBMIT CLICKED!');
    console.log('📋 Form Data:', formData);
    console.log('📸 New Images:', images.length);
    console.log('🖼️ Existing Images:', existingImageUrls.length);

    // Auth check - must be logged in to submit
    if (!user) {
      toast.error('You must be logged in to post an item.');
      leaving.current = true;
      navigate('/auth', { state: { from: '/post-item' } });
      return;
    }

    // Validation
    const requiredFields = ['title', 'description', 'category', 'condition', 'priceRange'];
    const missingFields = requiredFields.filter(field => !formData[field as keyof typeof formData]);
    if (missingFields.length > 0) {
      console.log('❌ Missing fields:', missingFields);
      toast.error(`Please fill in: ${missingFields.join(', ')}`);
      return;
    }

    // For editing, images are optional if there are existing ones
    if (!isEditing && images.length === 0) {
      console.log('❌ No images');
      toast.error('Please add at least one image');
      return;
    }
    if (isEditing && images.length === 0 && existingImageUrls.length === 0) {
      console.log('❌ No images in edit mode');
      toast.error('Please add at least one image');
      return;
    }

    // Validation for preferences (right column) - all fields are now mandatory

    if (formData.lookingForCategories.length === 0) {
      toast.error("Please select at least one category you're looking for");
      return;
    }

    // Require at least one subcategory across the selected categories
    const totalSelectedSubcats = Object.values(formData.lookingForSubcategories || {}).reduce((sum, arr) => sum + ((arr as string[] | undefined)?.length || 0), 0);
    if (totalSelectedSubcats === 0) {
      toast.error("Please select at least one subcategory you're looking for");
      return;
    }
    if (formData.lookingForConditions.length === 0) {
      toast.error("Please select at least one condition you're looking for");
      return;
    }
    if (formData.lookingForPriceRanges.length === 0) {
      toast.error("Please select at least one price range you're looking for");
      return;
    }

    // Check image originality before proceeding (unless user already confirmed)
    const firstImage = images[0];
    if (!proceedWithSubmit && images.length > 0 && firstImage) {
      const checkResult = await checkImageOriginality(firstImage);
      if (!checkResult.isOriginal) {
        setImageWarningMessage(checkResult.warning || 'This image appears on multiple websites. Please ensure you own the rights to this photo.');
        setShowImageWarning(true);
        return; // Stop here and wait for user decision
      }
    }
    console.log('✅ Validation passed, submitting...');
    setIsSubmitting(true);
    try {
      // Upload new images if any
      let newImageUrls: string[] = [];
      if (images.length > 0) {
        console.log('📸 Uploading new images...');
        newImageUrls = await uploadImages();
        console.log('✅ New images uploaded:', newImageUrls);
      }

      // Combine existing and new image URLs
      const allImageUrls = [...existingImageUrls, ...newImageUrls];

      // Parse price range
      const [minPrice, maxPrice] = formData.priceRange.split('-').map(p => parseFloat(p.trim()));

      // Flatten subcategories for tags
      const subcategoryTags = Object.values(formData.lookingForSubcategories).flat();
      const allTags = formData.subcategory ? [formData.subcategory, ...subcategoryTags] : subcategoryTags;
      console.log('💾 SUBMISSION DEBUG: Form data before save:');
      console.log('🔍 lookingForDescription:', formData.lookingForDescription);
      console.log('🔍 lookingForCategories:', formData.lookingForCategories);
      console.log('🔍 lookingForConditions:', formData.lookingForConditions);
      console.log('🔍 lookingForPriceRanges:', formData.lookingForPriceRanges);
      console.log('🔍 lookingForSubcategories:', formData.lookingForSubcategories);
      const lookingForPriceRanges = formData.lookingForPriceRanges.map(range => range.replace('$', ''));

      // Prepare item data
      const itemData = {
        user_id: user!.id,
        name: formData.title,
        description: formData.description,
        image_urls: allImageUrls,
        category: formData.category,
        condition: formData.condition,
        tags: allTags,
        ...(minPrice !== undefined ? { price_range_min: minPrice } : {}),
        ...(maxPrice !== undefined ? { price_range_max: maxPrice } : {}),
        looking_for_description: formData.lookingForDescription,
        looking_for_categories: formData.lookingForCategories,
        looking_for_conditions: formData.lookingForConditions,
        looking_for_price_ranges: lookingForPriceRanges,
        status: 'published',
        is_available: true,
        is_hidden: false,
        updated_at: new Date().toISOString()
      };
      console.log('💾 Saving to database:', itemData);
      if (isEditing) {
        // Update existing item
        const {
          data,
          error
        } = await supabase.from('items').update(itemData).eq('id', itemId).eq('user_id', user!.id).select().single();
        if (error) {
          console.error('❌ Update error:', error);
          throw new Error(`Failed to update item: ${error.message}`);
        }
        console.log('✅ Item updated successfully:', data);
        toast.success('Item updated successfully!');
      } else {
        // Insert new item
        const {
          data,
          error
        } = await supabase.from('items').insert(itemData).select().single();
        if (error) {
          console.error('❌ Insert error:', error);
          throw new Error(`Failed to save item: ${error.message}`);
        }
        console.log('✅ Item created successfully:', data);
        toast.success('Item posted successfully!');
      }
      leaving.current = true;
      navigate('/profile');
    } catch (error) {
      console.error('❌ Submission error:', error);
      toast.error(error instanceof Error ? error.message : `Failed to ${isEditing ? 'update' : 'post'} item. Please try again.`);
    } finally {
      setIsSubmitting(false);
      setProceedWithSubmit(false); // Reset for next submission
    }
  };
  const canDraft = !!user && draftOffered(isEditing, itemStatus);
  const dirty = !loading && hasUnsavedChanges(savedSnapshot.current, itemFormSnapshot(formData, existingImageUrls, images.length));
  const blocker = useBlocker({
    shouldBlockFn: () => dirty && !leaving.current,
    enableBeforeUnload: () => dirty && !leaving.current,
    withResolver: true,
  });

  // Saves whatever is filled in so far as a draft only its owner sees. True when it was saved.
  const saveDraft = async (): Promise<boolean> => {
    if (!user || isSavingDraft) return false;
    if (!canSaveAsDraft(formData.title, images.length + existingImageUrls.length)) {
      toast.error('Add a title or a photo to save a draft');
      return false;
    }
    setIsSavingDraft(true);
    try {
      const newImageUrls = images.length > 0 ? await uploadImages() : [];
      const allImageUrls = [...existingImageUrls, ...newImageUrls];
      const [minPrice, maxPrice] = formData.priceRange ? formData.priceRange.split('-').map(p => parseFloat(p.trim())) : [];
      const subcategoryTags = Object.values(formData.lookingForSubcategories).flat();
      const draft = {
        name: formData.title.trim(),
        description: formData.description,
        image_url: allImageUrls[0] ?? null,
        image_urls: allImageUrls,
        category: formData.category || null,
        condition: formData.condition || null,
        tags: formData.subcategory ? [formData.subcategory, ...subcategoryTags] : subcategoryTags,
        price_range_min: minPrice !== undefined && !Number.isNaN(minPrice) ? minPrice : null,
        price_range_max: maxPrice !== undefined && !Number.isNaN(maxPrice) ? maxPrice : null,
        looking_for_description: formData.lookingForDescription,
        looking_for_categories: formData.lookingForCategories,
        looking_for_conditions: formData.lookingForConditions,
        looking_for_price_ranges: formData.lookingForPriceRanges.map(range => range.replace('$', '')),
        updated_at: new Date().toISOString(),
      };
      if (isEditing) {
        // Only a draft is saved this way; a posted listing is never turned back into a draft.
        const { data, error } = await supabase.from('items').update(draft).eq('id', itemId).eq('user_id', user.id).eq('status', 'draft').select('id').maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error('This item is no longer a draft.');
      } else {
        const { error } = await supabase.from('items').insert({ ...draft, user_id: user.id, status: 'draft', is_available: true, is_hidden: false });
        if (error) throw new Error(error.message);
      }
      toast.success('Draft saved');
      leaving.current = true;
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the draft. Please try again.');
      return false;
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Clicks made while a post is still being checked or saved are ignored, so one item is never posted several times.
  const latestSubmit = useRef(runSubmit);
  latestSubmit.current = runSubmit;
  const submitOnce = useRef(singleFlight(() => latestSubmit.current()));
  const handleSubmit = () => submitOnce.current();
  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading item data...</p>
        </div>
      </div>;
  }
  return <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 pt-24 pb-8 max-w-7xl">
        {isEditing && (
        <button
          type="button"
          aria-label="Go back"
          onClick={() => navigate('/profile')}
          className="mb-2 ml-4 flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-muted"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
          {/* Left Column - What You're Offering */}
          <Card className="rounded-none border-0 shadow-none pb-6 lg:pb-0 lg:pr-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              
              {isEditing ? 'Edit Your Item' : 'What You\'re Offering'}
            </CardTitle>
            <p className="text-muted-foreground mt-2">{isEditing ? 'Update your item details' : 'Tell us about the item you want to trade'}</p>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Images */}
            <div className="space-y-2">
              <Label>Images ({images.length} uploaded)</Label>
              <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 cursor-pointer transition-colors" onClick={handleImageClick}>
                <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <input type="file" multiple accept="image/*" onChange={handleImageUpload} className="hidden" id="image-upload" />
                <div className="text-sm text-muted-foreground hover:text-foreground">
                  Click to upload images or drag and drop
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  PNG, JPG, GIF up to 10MB each
                </div>
              </div>
              
              {/* Existing Images Display */}
              {existingImageUrls.length > 0 && <div className="space-y-2">
                  <Label>Current Images ({existingImageUrls.length})</Label>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {existingImageUrls.map((url, idx) => <div key={idx} className="relative group">
                        <img src={url} alt={`Current ${idx + 1}`} className="w-full h-32 object-cover rounded-lg border" />
                        <button type="button" onClick={() => removeExistingImage(url)} className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600">
                          <X className="w-4 h-4" />
                        </button>
                      </div>)}
                  </div>
                </div>}
              
              {/* New Images Display */}
              {images.length > 0 && <div className="space-y-2">
                  <Label>New Images ({images.length})</Label>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
                  {images.map((img, idx) => <div key={idx} className="relative group">
                      <img src={URL.createObjectURL(img)} alt={`Preview ${idx + 1}`} className="w-full h-32 object-cover rounded-lg border" />
                      <button type="button" onClick={() => removeImage(idx)} className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600">
                        <X className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-xs p-1 rounded-b-lg truncate">
                        {img.name}
                      </div>
                    </div>)}
                  </div>
                </div>}
            </div>

            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={formData.title} onChange={e => handleInputChange('title', e.target.value)} />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" value={formData.description} onChange={e => handleInputChange('description', e.target.value)} rows={4} className="resize-none" />
            </div>

            {/* Category */}
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={formData.category} onValueChange={value => handleInputChange('category', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="" />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(categories).map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Subcategory */}
            {formData.category && <div className="space-y-2">
                <Label>Subcategory</Label>
                <Select value={formData.subcategory} onValueChange={value => handleInputChange('subcategory', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories[formData.category as keyof typeof categories]?.map(subcat => <SelectItem key={subcat} value={subcat}>{subcat}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>}

            {/* Condition */}
            <div className="space-y-2">
              <Label>Condition</Label>
              <Select value={formData.condition} onValueChange={value => handleInputChange('condition', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="" />
                </SelectTrigger>
                <SelectContent>
                  {conditions.map(condition => <SelectItem key={condition} value={condition}>{condition}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Price Range */}
            <div className="space-y-2">
              <Label>Price Range</Label>
              <Select value={formData.priceRange} onValueChange={value => handleInputChange('priceRange', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="" />
                </SelectTrigger>
                <SelectContent>
                  {priceRanges.map(range => <SelectItem key={range} value={range}>${range}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            </CardContent>
          </Card>

          {/* Right Column - What You're Looking For */}
          <Card className="rounded-none border-0 border-t border-border shadow-none pt-6 lg:pt-0 lg:pl-6 lg:border-t-0 lg:border-l">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                
                What You're Looking For
              </CardTitle>
              <p className="text-muted-foreground mt-2">Describe what you'd like to receive in return</p>
            </CardHeader>
            <CardContent className="space-y-6">

              {/* Looking For Categories */}
              <div className="space-y-2">
                <Label>Categories you're interested in</Label>
                <div className="space-y-3">
                  {Object.keys(categories).map(cat => <div key={cat} className="space-y-2">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input type="checkbox" checked={formData.lookingForCategories.includes(cat)} onChange={() => handleArrayToggle('lookingForCategories', cat)} className="rounded accent-trademate-blue" />
                        <span className="text-sm">{cat}</span>
                      </label>
                      
                      {/* Subcategories - Show when category is selected */}
                      {formData.lookingForCategories.includes(cat) && <div className="ml-6 grid grid-cols-1 gap-1 bg-muted/30 p-3 rounded-lg">
                          {categories[cat as keyof typeof categories].map(subcat => <label key={subcat} className="flex items-center space-x-2 cursor-pointer">
                              <input type="checkbox" checked={formData.lookingForSubcategories[cat]?.includes(subcat) || false} onChange={() => handleSubcategoryToggle(cat, subcat)} className="rounded text-xs accent-trademate-blue" />
                              <span className="text-xs text-muted-foreground">{subcat}</span>
                            </label>)}
                        </div>}
                    </div>)}
                </div>
              </div>

              {/* Looking For Conditions */}
              <div className="space-y-2">
                <Label>Acceptable conditions</Label>
                <div className="grid grid-cols-2 gap-2">
                  {conditions.map(condition => <label key={condition} className="flex items-center space-x-2 cursor-pointer">
                      <input type="checkbox" checked={formData.lookingForConditions.includes(condition)} onChange={() => handleArrayToggle('lookingForConditions', condition)} className="rounded accent-trademate-blue" />
                      <span className="text-sm">{condition}</span>
                    </label>)}
                </div>
              </div>

              {/* Looking For Price Ranges */}
              <div className="space-y-2">
                <Label>Price ranges you're interested in</Label>
                <div className="grid grid-cols-2 gap-2">
                  {priceRanges.map(range => <label key={range} className="flex items-center space-x-2 cursor-pointer">
                      <input type="checkbox" checked={formData.lookingForPriceRanges.includes(range)} onChange={() => handleArrayToggle('lookingForPriceRanges', range)} className="rounded accent-trademate-blue" />
                      <span className="text-sm">${range}</span>
                    </label>)}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Submit Button - Full Width Below Both Columns */}
            <div className="mt-8 text-center text-xs text-muted-foreground">
              Please review our{' '}
              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" className="underline underline-offset-2">Posting Rules</button>
                </DialogTrigger>
                <DialogContent overlayClassName="z-[10000]" className="z-[10000] w-[calc(100%-2rem)] max-w-3xl max-h-[85dvh] flex flex-col">
                  <DialogHeader className="shrink-0">
                    <DialogTitle>Posting Rules and Guidelines</DialogTitle>
                    <DialogDescription>Keep SwapsCircle safe and fair. Review these rules before posting.</DialogDescription>
                  </DialogHeader>
                  <div className="min-h-0 overflow-y-auto">
                    <PostingRulesContent />
                  </div>
                  <DialogFooter className="shrink-0 gap-2">
                    <DialogClose asChild><Button type="button" variant="outline">Close</Button></DialogClose>
                    <Button asChild><Link to="/posting-rules">Go to Posting Rules page</Link></Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>{' '}
              before posting.
            </div>
        <div className="mt-3 flex gap-3">
          <Button type="button" variant="outline" size="lg" disabled={isSubmitting || isSavingDraft} onClick={() => navigate(isEditing || user ? '/profile' : '/home')}>
            Cancel
          </Button>
          {canDraft && (
            <Button type="button" variant="outline" size="lg" disabled={isSubmitting || isSavingDraft} onClick={async () => { if (await saveDraft()) navigate('/profile'); }}>
              {isSavingDraft ? 'Saving...' : 'Save as draft'}
            </Button>
          )}
          <Button onClick={handleSubmit} disabled={isSubmitting || isSavingDraft} className="flex-1 bg-trademate-blue hover:bg-trademate-blue/90 text-white" size="lg">
            {isSubmitting ? (isEditing && itemStatus !== 'draft' ? 'Updating...' : 'Posting...') : isEditing && itemStatus !== 'draft' ? 'Update Item' : 'Post Item'}
          </Button>
        </div>
      </div>
      
      {/* Asked when leaving with changes that were not saved */}
      <AlertDialog open={blocker.status === 'blocked'} onOpenChange={(open) => { if (!open) blocker.reset?.(); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              {canDraft ? 'Your changes have not been saved. You can save this item as a draft and finish it later.' : 'Your changes have not been saved.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSavingDraft}>Keep editing</AlertDialogCancel>
            {canDraft && (
              <Button type="button" variant="outline" disabled={isSavingDraft} onClick={async () => { if (await saveDraft()) blocker.proceed?.(); else blocker.reset?.(); }}>
                {isSavingDraft ? 'Saving...' : 'Save as draft'}
              </Button>
            )}
            <Button type="button" variant="destructive" disabled={isSavingDraft} onClick={() => { leaving.current = true; blocker.proceed?.(); }}>
              Leave without saving
            </Button>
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
    </div>;
};
export default PostItemNew;