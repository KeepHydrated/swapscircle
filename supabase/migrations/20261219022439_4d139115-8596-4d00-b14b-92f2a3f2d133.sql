DROP POLICY "People follow as themselves, never across a block" ON public.profile_follows;
CREATE POLICY "People follow as themselves, never across a block"
  ON public.profile_follows FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = follower_id
    AND NOT EXISTS (
      SELECT 1 FROM public.blocked_users b
      WHERE (b.blocker_id = follower_id AND b.blocked_id = following_id)
         OR (b.blocker_id = following_id AND b.blocked_id = follower_id)
    )
  );
DROP POLICY "People unfollow, or remove a follower of theirs" ON public.profile_follows;
CREATE POLICY "People unfollow, or remove a follower of theirs"
  ON public.profile_follows FOR DELETE TO authenticated
  USING ((select auth.uid()) = follower_id OR (select auth.uid()) = following_id);