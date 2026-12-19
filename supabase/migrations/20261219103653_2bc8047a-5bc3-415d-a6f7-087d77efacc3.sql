CREATE OR REPLACE FUNCTION public.check_draft_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    draft_count INTEGER;
BEGIN
    -- Only drafts count toward the limit; the draft being saved is not counted against itself.
    IF NEW.status = 'draft' THEN
        SELECT COUNT(*)
        INTO draft_count
        FROM public.items
        WHERE user_id = NEW.user_id AND status = 'draft' AND id <> NEW.id;

        IF draft_count >= 5 THEN
            RAISE EXCEPTION 'You can save up to 5 drafts. Post or delete one before saving another.';
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;