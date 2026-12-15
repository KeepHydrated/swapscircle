CREATE TABLE public.item_like_totals (
 item_id uuid PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
 like_count bigint NOT NULL DEFAULT 0
);
GRANT SELECT ON public.item_like_totals TO anon, authenticated;
GRANT ALL ON public.item_like_totals TO service_role;
ALTER TABLE public.item_like_totals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can read aggregate item likes" ON public.item_like_totals FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.item_like_totals(item_id, like_count) SELECT item_id, count(DISTINCT user_id) FROM public.liked_items GROUP BY item_id;
CREATE OR REPLACE FUNCTION public.update_item_like_total() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target_id uuid;
BEGIN
 FOR target_id IN SELECT DISTINCT id FROM unnest(ARRAY[CASE WHEN TG_OP <> 'INSERT' THEN OLD.item_id END, CASE WHEN TG_OP <> 'DELETE' THEN NEW.item_id END]) AS ids(id) WHERE id IS NOT NULL LOOP
  PERFORM 1 FROM public.items WHERE id = target_id FOR UPDATE;
  IF FOUND THEN
   INSERT INTO public.item_like_totals(item_id, like_count)
   SELECT target_id, count(DISTINCT user_id) FROM public.liked_items WHERE item_id = target_id
   ON CONFLICT(item_id) DO UPDATE SET like_count = EXCLUDED.like_count;
  END IF;
 END LOOP;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.update_item_like_total() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER refresh_item_like_total AFTER INSERT OR UPDATE OR DELETE ON public.liked_items FOR EACH ROW EXECUTE FUNCTION public.update_item_like_total();
CREATE OR REPLACE FUNCTION public.get_item_like_counts(item_ids uuid[])
RETURNS TABLE(item_id uuid, like_count bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$ SELECT t.item_id, t.like_count FROM public.item_like_totals t WHERE t.item_id = ANY(item_ids); $$;
REVOKE ALL ON FUNCTION public.get_item_like_counts(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_item_like_counts(uuid[]) TO anon, authenticated, service_role;