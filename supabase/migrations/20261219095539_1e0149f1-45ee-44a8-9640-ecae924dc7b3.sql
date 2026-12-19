DROP POLICY IF EXISTS "Signed-in users can read liked items for mutual matching" ON public.liked_items;
CREATE POLICY "Owners can read likes on their own items"
  ON public.liked_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.items i
      WHERE i.id = liked_items.item_id AND i.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Allow authenticated users to delete temp images" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload temp images" ON storage.objects;
CREATE POLICY "Users can upload their own temp item images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'items'
    AND (storage.foldername(name))[1] = 'temp'
    AND (storage.foldername(name))[2] = (select auth.uid())::text
  );
CREATE POLICY "Users can delete their own temp item images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'items'
    AND (storage.foldername(name))[1] = 'temp'
    AND (storage.foldername(name))[2] = (select auth.uid())::text
  );