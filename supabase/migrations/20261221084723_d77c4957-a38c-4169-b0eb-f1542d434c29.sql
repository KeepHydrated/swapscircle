CREATE TABLE public.member_approx_locations (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  city text,
  region text,
  country text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.member_approx_locations TO authenticated;
GRANT ALL ON public.member_approx_locations TO service_role;

ALTER TABLE public.member_approx_locations ENABLE ROW LEVEL SECURITY;

-- Only staff can read; nobody writes directly (the function below is the only write path).
CREATE POLICY "Staff can view approximate member locations"
ON public.member_approx_locations FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.user_roles
  WHERE user_roles.user_id = auth.uid()
    AND (user_roles.role = 'admin'::app_role OR user_roles.role = 'moderator'::app_role)
    AND user_roles.is_active = true
));

-- Saves the signed-in person's own approximate city, as worked out from their connection.
CREATE OR REPLACE FUNCTION public.record_approx_location(p_city text, p_region text, p_country text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_city text := nullif(left(btrim(coalesce(p_city, '')), 80), '');
  v_region text := nullif(left(btrim(coalesce(p_region, '')), 80), '');
  v_country text := nullif(left(btrim(coalesce(p_country, '')), 80), '');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign-in required';
  END IF;
  IF v_city IS NULL AND v_region IS NULL AND v_country IS NULL THEN
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid()) THEN
    RETURN;
  END IF;
  INSERT INTO public.member_approx_locations AS m (user_id, city, region, country, updated_at)
  VALUES (auth.uid(), v_city, v_region, v_country, now())
  ON CONFLICT (user_id) DO UPDATE
    SET city = EXCLUDED.city, region = EXCLUDED.region, country = EXCLUDED.country, updated_at = now()
    WHERE (m.city, m.region, m.country) IS DISTINCT FROM (EXCLUDED.city, EXCLUDED.region, EXCLUDED.country);
END;
$$;

REVOKE ALL ON FUNCTION public.record_approx_location(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_approx_location(text, text, text) TO authenticated;