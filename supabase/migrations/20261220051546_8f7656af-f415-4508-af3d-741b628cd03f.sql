CREATE OR REPLACE VIEW public.public_profiles
WITH (security_invoker = false) AS
SELECT profiles.id,
    profiles.username,
    profiles.avatar_url,
    profiles.name,
    profiles.bio,
    profiles.created_at,
    profiles.show_location,
    profiles.vacation_mode,
        CASE
            WHEN (profiles.show_location = true AND auth.uid() IS NOT NULL) THEN profiles.location
            ELSE NULL::text
        END AS location
   FROM public.profiles;

REVOKE ALL ON public.public_profiles FROM anon, authenticated;
GRANT SELECT ON public.public_profiles TO anon, authenticated;
GRANT ALL ON public.public_profiles TO service_role;