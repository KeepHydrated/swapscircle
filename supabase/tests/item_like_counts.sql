-- Read-only regression checks: every returned boolean must be true.
-- Each person counts once even when their like belongs to multiple item pairs.
WITH expected AS (
  SELECT item_id, count(DISTINCT user_id) AS like_count
  FROM public.liked_items GROUP BY item_id
), actual AS (
  SELECT * FROM public.item_like_totals
)
SELECT NOT EXISTS (
  SELECT 1 FROM expected e FULL JOIN actual a USING (item_id)
  WHERE COALESCE(e.like_count, 0) <> COALESCE(a.like_count, 0)
) AS totals_match_saved_likes;

-- The aggregate response exposes only item IDs and totals, never liker IDs.
SELECT pg_get_function_result('public.get_item_like_counts(uuid[])'::regprocedure)
  = 'TABLE(item_id uuid, like_count bigint)' AS only_aggregate_fields;

-- An unknown item has no aggregate row; the shared display converts it to zero.
SELECT NOT EXISTS (
  SELECT 1 FROM public.item_like_totals WHERE item_id = '00000000-0000-0000-0000-000000000000'::uuid
) AS no_likes_returns_no_rows;
