CREATE OR REPLACE FUNCTION public.get_user_friend_ids(target_user uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT DISTINCT CASE WHEN fr.requester_id = target_user THEN fr.recipient_id ELSE fr.requester_id END
  FROM public.friend_requests fr
  WHERE fr.status = 'accepted'
    AND (fr.requester_id = target_user OR fr.recipient_id = target_user)
    AND auth.uid() IS NOT NULL
$$;

REVOKE ALL ON FUNCTION public.get_user_friend_ids(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_friend_ids(uuid) TO authenticated, service_role;