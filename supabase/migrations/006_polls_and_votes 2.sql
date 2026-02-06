-- ============================================================================
-- NORTHSTAR v2 - Polls & Poll Votes
-- Migration 006: Create polls and poll_votes tables for the social feed
--
-- Tables:
--   polls      - User-generated polls (question + options + vote counts)
--   poll_votes - Individual vote records (one per user per poll)
--
-- Also creates:
--   RLS policies, indexes, moddatetime trigger,
--   cast_poll_vote RPC function for atomic vote counting
-- ============================================================================


-- ============================================================================
-- 1. POLLS
-- User-generated polls for the social feed.
-- ============================================================================
CREATE TABLE public.polls (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    question        text NOT NULL CHECK (char_length(question) <= 200),
    options         text[] NOT NULL CHECK (array_length(options, 1) BETWEEN 2 AND 6),
    votes           integer[] NOT NULL,       -- vote counts per option, parallel to options[]
    total_votes     integer NOT NULL DEFAULT 0,
    expires_at      timestamptz,

    created_at      timestamptz DEFAULT now()
);

COMMENT ON TABLE public.polls IS 'User-generated polls for the social feed';


-- ============================================================================
-- 2. POLL_VOTES
-- Individual vote records. One vote per user per poll.
-- ============================================================================
CREATE TABLE public.poll_votes (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    poll_id     uuid NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,
    option_idx  integer NOT NULL CHECK (option_idx >= 0),

    created_at  timestamptz NOT NULL DEFAULT now(),

    UNIQUE (user_id, poll_id)
);

COMMENT ON TABLE public.poll_votes IS 'Individual poll vote records (one per user per poll)';


-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
ALTER TABLE public.polls      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;

-- Polls: all authenticated users can read all polls (social feed)
CREATE POLICY polls_select ON public.polls
    FOR SELECT TO authenticated
    USING (true);

-- Polls: users can only insert their own
CREATE POLICY polls_insert ON public.polls
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- Polls: owner can delete
CREATE POLICY polls_delete ON public.polls
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- Poll votes: users can see their own votes
CREATE POLICY poll_votes_select ON public.poll_votes
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- Poll votes: users can only vote as themselves
CREATE POLICY poll_votes_insert ON public.poll_votes
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- No UPDATE or DELETE on poll_votes — votes are final


-- ============================================================================
-- INDEXES
-- ============================================================================

-- Feed ordering (newest first)
CREATE INDEX idx_polls_created_at_desc
    ON public.polls (created_at DESC);

-- User's polls lookup
CREATE INDEX idx_polls_user_id
    ON public.polls (user_id);

-- Votes per poll lookup
CREATE INDEX idx_poll_votes_poll_id
    ON public.poll_votes (poll_id);

-- user_id + poll_id already covered by UNIQUE constraint


-- ============================================================================
-- RPC FUNCTION FOR ATOMIC VOTE COUNTING
-- Using SECURITY DEFINER so this can update polls.votes and polls.total_votes
-- without granting broad UPDATE access on the polls table.
--
-- NOTE: PostgreSQL arrays are 1-indexed, so JS index 0 maps to SQL [1].
-- The function accepts 0-based JS index and adds 1 internally.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.cast_poll_vote(p_poll_id uuid, p_option_idx integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.polls
    SET votes[p_option_idx + 1] = votes[p_option_idx + 1] + 1,
        total_votes = total_votes + 1
    WHERE id = p_poll_id;
END;
$$;
