CREATE OR REPLACE FUNCTION public.sync_item_main_image()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.image_urls IS NOT NULL AND array_length(NEW.image_urls, 1) > 0 THEN
    NEW.image_url := NEW.image_urls[1];
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_item_main_image ON public.items;
CREATE TRIGGER sync_item_main_image
BEFORE INSERT OR UPDATE OF image_urls, image_url ON public.items
FOR EACH ROW EXECUTE FUNCTION public.sync_item_main_image();