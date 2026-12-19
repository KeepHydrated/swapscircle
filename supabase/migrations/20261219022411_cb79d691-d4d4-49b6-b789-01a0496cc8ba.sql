CREATE TABLE public.profile_follows (
  follower_id uuid NOT NULL,
  following_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CONSTRAINT profile_follows_not_self CHECK (follower_id <> following_id)
);
CREATE INDEX profile_follows_following_idx ON public.profile_follows (following_id);

GRANT SELECT, INSERT, DELETE ON public.profile_follows TO authenticated;
GRANT ALL ON public.profile_follows TO service_role;

ALTER TABLE public.profile_follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in people can see who follows whom"
  ON public.profile_follows FOR SELECT TO authenticated USING (true);

CREATE POLICY "People follow as themselves, never across a block"
  ON public.profile_follows FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = follower_id
    AND NOT EXISTS (
      SELECT 1 FROM public.blocked_users b
      WHERE (b.blocker_id = follower_id AND b.blocked_id = following_id)
         OR (b.blocker_id = following_id AND b.blocked_id = follower_id)
    )
  );

CREATE POLICY "People unfollow, or remove a follower of theirs"
  ON public.profile_follows FOR DELETE TO authenticated
  USING (auth.uid() = follower_id OR auth.uid() = following_id);

-- Blocking someone ends following in both directions.
CREATE OR REPLACE FUNCTION public.remove_follows_on_block()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.profile_follows f
  WHERE (f.follower_id = NEW.blocker_id AND f.following_id = NEW.blocked_id)
     OR (f.follower_id = NEW.blocked_id AND f.following_id = NEW.blocker_id);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.remove_follows_on_block() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER remove_follows_on_block
  AFTER INSERT ON public.blocked_users
  FOR EACH ROW EXECUTE FUNCTION public.remove_follows_on_block();

-- Carry existing connections over: friends follow each other, and a waiting request becomes a follow by the person who sent it.
INSERT INTO public.profile_follows (follower_id, following_id)
SELECT DISTINCT fr.requester_id, fr.recipient_id
FROM public.friend_requests fr
WHERE fr.status IN ('pending', 'accepted')
  AND fr.requester_id IS NOT NULL AND fr.recipient_id IS NOT NULL
  AND fr.requester_id <> fr.recipient_id
  AND NOT EXISTS (
    SELECT 1 FROM public.blocked_users b
    WHERE (b.blocker_id = fr.requester_id AND b.blocked_id = fr.recipient_id)
       OR (b.blocker_id = fr.recipient_id AND b.blocked_id = fr.requester_id)
  )
ON CONFLICT DO NOTHING;

INSERT INTO public.profile_follows (follower_id, following_id)
SELECT DISTINCT fr.recipient_id, fr.requester_id
FROM public.friend_requests fr
WHERE fr.status = 'accepted'
  AND fr.requester_id IS NOT NULL AND fr.recipient_id IS NOT NULL
  AND fr.requester_id <> fr.recipient_id
  AND NOT EXISTS (
    SELECT 1 FROM public.blocked_users b
    WHERE (b.blocker_id = fr.requester_id AND b.blocked_id = fr.recipient_id)
       OR (b.blocker_id = fr.recipient_id AND b.blocked_id = fr.requester_id)
  )
ON CONFLICT DO NOTHING;