DROP POLICY IF EXISTS "Anyone can view message attachments" ON storage.objects;
CREATE POLICY "Users can list their own message attachments" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'message-attachments' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS "Give public access to report attachments" ON storage.objects;
DROP POLICY IF EXISTS "Give public access to report-attachments" ON storage.objects;
CREATE POLICY "Reporters and staff can list report attachments" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'report-attachments'
    AND (
      (storage.foldername(name))[1] = (select auth.uid())::text
      OR public.is_admin((select auth.uid()))
      OR public.is_moderator((select auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Allow authenticated uploads to report-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload report attachments" ON storage.objects;