DROP POLICY "Staff can view approximate member locations" ON public.member_approx_locations;
CREATE POLICY "Staff can view approximate member locations"
ON public.member_approx_locations FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.user_roles
  WHERE user_roles.user_id = (select auth.uid())
    AND (user_roles.role = 'admin'::app_role OR user_roles.role = 'moderator'::app_role)
    AND user_roles.is_active = true
));