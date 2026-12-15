CREATE OR REPLACE FUNCTION public.get_item_like_counts(item_ids uuid[])
RETURNS TABLE(item_id uuid, like_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT l.item_id, count(DISTINCT l.user_id)
  FROM public.liked_items l
  WHERE l.item_id = ANY(item_ids)
  GROUP BY l.item_id;
$$;
REVOKE ALL ON FUNCTION public.get_item_like_counts(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_item_like_counts(uuid[]) TO anon, authenticated, service_role;