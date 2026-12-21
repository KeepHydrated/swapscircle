REVOKE ALL ON public.member_approx_locations FROM anon, PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.member_approx_locations FROM authenticated;