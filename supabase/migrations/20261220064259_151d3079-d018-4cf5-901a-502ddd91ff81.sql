CREATE OR REPLACE FUNCTION public.public_profile_totals(p_user_id uuid)
RETURNS TABLE(trades_completed bigint, follower_count bigint, following_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (SELECT count(*) FROM public.trade_conversations t
      WHERE t.status = 'completed' AND (t.requester_id = p_user_id OR t.owner_id = p_user_id)),
    (SELECT count(*) FROM public.profile_follows f WHERE f.following_id = p_user_id),
    (SELECT count(*) FROM public.profile_follows f WHERE f.follower_id = p_user_id);
$$;

REVOKE ALL ON FUNCTION public.public_profile_totals(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_profile_totals(uuid) TO anon, authenticated, service_role;