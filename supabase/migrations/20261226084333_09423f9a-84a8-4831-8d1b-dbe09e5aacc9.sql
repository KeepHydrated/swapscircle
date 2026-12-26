DROP POLICY "Allow public read access to books" ON public.books;
DROP POLICY "Books are viewable by everyone" ON public.books;
DROP POLICY "Authenticated users can create books" ON public.books;
CREATE POLICY "Owners can view their books" ON public.books FOR SELECT TO authenticated USING (created_by = auth.uid());
CREATE POLICY "Owners can create their books" ON public.books FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

DROP POLICY "Authenticated users can create discussions" ON public.discussions;
DROP POLICY "Authenticated users can read all discussions" ON public.discussions;
DROP POLICY "Discussions are viewable by everyone" ON public.discussions;
CREATE POLICY "Owners can view their discussions" ON public.discussions FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY "Anyone can view comment votes" ON public.comment_votes;
CREATE POLICY "Owners can view their comment votes" ON public.comment_votes FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY "Anyone can view discussion likes" ON public.discussion_likes;
CREATE POLICY "Owners can view their discussion likes" ON public.discussion_likes FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY "Anyone can view offers" ON public.offers;
CREATE POLICY "Owners can view their offers" ON public.offers FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY "Anyone can view submission comments" ON public.submission_comments;
CREATE POLICY "Owners can view their submission comments" ON public.submission_comments FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY "Anyone can view task comments" ON public.task_comments;
CREATE POLICY "Owners can view their task comments" ON public.task_comments FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY "Anyone can view website comments" ON public.website_comments;
CREATE POLICY "Owners can view their website comments" ON public.website_comments FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY "Anyone can view website ratings" ON public.website_ratings;
CREATE POLICY "Owners can view their website ratings" ON public.website_ratings FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY "Users can view all awards given" ON public.user_awards;
CREATE POLICY "People can view awards they gave or got" ON public.user_awards FOR SELECT TO authenticated USING (user_id = auth.uid() OR given_by = auth.uid());

DROP POLICY "Anyone can view follows" ON public.follows;
CREATE POLICY "People can view their own follows" ON public.follows FOR SELECT TO authenticated USING (follower_id = auth.uid() OR following_id = auth.uid());

DROP POLICY "Anyone can view follows" ON public.creator_follows;
CREATE POLICY "Creators can view their followers" ON public.creator_follows FOR SELECT TO authenticated USING (creator_id = auth.uid());

DROP POLICY "Anyone can view submissions" ON public.task_submissions;
CREATE POLICY "Creators can view their submissions" ON public.task_submissions FOR SELECT TO authenticated USING (creator_id = auth.uid());

DROP POLICY "Anyone can view tasks" ON public.tasks;
CREATE POLICY "People can view their own tasks" ON public.tasks FOR SELECT TO authenticated USING (creator_id = auth.uid() OR author_id = auth.uid());

DROP POLICY "Anyone can view submission comment likes" ON public.submission_comment_likes;
DROP POLICY "Anyone can view submission likes" ON public.submission_likes;
DROP POLICY "Anyone can view task comment likes" ON public.task_comment_likes;
DROP POLICY "Anyone can view task likes" ON public.task_likes;