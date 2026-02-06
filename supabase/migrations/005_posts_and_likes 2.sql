-- ============================================================================
-- NORTHSTAR v2 - Posts & Post Likes
-- Migration 005: Create posts and post_likes tables for the social feed
--
-- Tables:
--   posts      - User-generated text posts (tweet-like, 500 char limit)
--   post_likes - Like relationships between users and posts
--
-- Also creates:
--   RLS policies, indexes, moddatetime trigger,
--   increment/decrement RPC functions for likes_count
-- ============================================================================


-- ============================================================================
-- 1. POSTS
-- User-generated text posts for the social feed.
-- ============================================================================
CREATE TABLE public.posts (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content         text NOT NULL CHECK (char_length(content) <= 500),
    likes_count     integer NOT NULL DEFAULT 0,
    replies_count   integer NOT NULL DEFAULT 0,

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.posts IS 'User-generated text posts for the social feed';


-- ============================================================================
-- 2. POST_LIKES
-- Like relationships between users and posts.
-- ============================================================================
CREATE TABLE public.post_likes (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    post_id     uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,

    created_at  timestamptz NOT NULL DEFAULT now(),

    UNIQUE (user_id, post_id)
);

COMMENT ON TABLE public.post_likes IS 'User likes on posts (unique per user+post)';


-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
ALTER TABLE public.posts      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;

-- Posts: all authenticated users can read all posts (social feed)
CREATE POLICY posts_select ON public.posts
    FOR SELECT TO authenticated
    USING (true);

-- Posts: users can only insert their own
CREATE POLICY posts_insert ON public.posts
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- Posts: owner can update (for future editing)
CREATE POLICY posts_update ON public.posts
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- Posts: owner can delete
CREATE POLICY posts_delete ON public.posts
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- Post likes: users can see their own likes
CREATE POLICY post_likes_select ON public.post_likes
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- Post likes: users can only like as themselves
CREATE POLICY post_likes_insert ON public.post_likes
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- Post likes: users can only unlike their own likes
CREATE POLICY post_likes_delete ON public.post_likes
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- INDEXES
-- ============================================================================

-- User's posts lookup
CREATE INDEX idx_posts_user_id
    ON public.posts (user_id);

-- Feed ordering (newest first)
CREATE INDEX idx_posts_created_at_desc
    ON public.posts (created_at DESC);

-- Count likes per post (post_id lookup)
CREATE INDEX idx_post_likes_post_id
    ON public.post_likes (post_id);

-- user_id + post_id already covered by UNIQUE constraint


-- ============================================================================
-- MODDATETIME TRIGGER
-- ============================================================================
CREATE TRIGGER set_updated_at_posts
    BEFORE UPDATE ON public.posts
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);


-- ============================================================================
-- RPC FUNCTIONS FOR LIKE COUNT
-- Using SECURITY DEFINER so these can update posts.likes_count
-- without granting broad UPDATE access on the posts table.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.increment_post_likes(p_post_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    UPDATE public.posts
    SET likes_count = likes_count + 1
    WHERE id = p_post_id;
$$;

CREATE OR REPLACE FUNCTION public.decrement_post_likes(p_post_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    UPDATE public.posts
    SET likes_count = GREATEST(likes_count - 1, 0)
    WHERE id = p_post_id;
$$;
