CREATE OR REPLACE FUNCTION public.public_trade_counts(p_user_ids uuid[])
RETURNS TABLE(user_id uuid, trades_completed bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT u.id,
    (SELECT count(*) FROM public.trade_conversations t
      WHERE t.status = 'completed' AND (t.requester_id = u.id OR t.owner_id = u.id))
  FROM (SELECT DISTINCT x AS id FROM unnest(p_user_ids[1:1000]) AS x WHERE x IS NOT NULL) u;
$function$;

REVOKE ALL ON FUNCTION public.public_trade_counts(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_trade_counts(uuid[]) TO anon, authenticated, service_role;