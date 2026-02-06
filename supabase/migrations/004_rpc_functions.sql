-- ============================================================================
-- NORTHSTAR v2 - RPC Functions
-- Migration 004: Server-side functions called via supabase.rpc()
--
-- Functions discovered from codebase analysis:
--   - increment_fork_count   (strategySharing.js -> forkStrategy)
--   - increment_follower_count (copyTrading.js -> startCopying)
--   - decrement_follower_count (copyTrading.js -> stopCopying)
-- ============================================================================


-- ============================================================================
-- INCREMENT_FORK_COUNT
-- Atomically increment the fork_count on a shared strategy.
-- Called when a user forks a public strategy.
--
-- Usage: supabase.rpc('increment_fork_count', { strategy_id: '...' })
-- ============================================================================
CREATE OR REPLACE FUNCTION public.increment_fork_count(strategy_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    UPDATE public.shared_strategies
    SET fork_count = fork_count + 1
    WHERE id = strategy_id;

    -- Also update strategy_stats if row exists
    UPDATE public.strategy_stats
    SET total_copies = total_copies + 1
    WHERE strategy_stats.strategy_id = increment_fork_count.strategy_id;
END;
$$;

-- Grant execute to authenticated users (RLS on the underlying table still applies
-- for reads, but SECURITY DEFINER allows the counter update).
GRANT EXECUTE ON FUNCTION public.increment_fork_count(uuid) TO authenticated;

COMMENT ON FUNCTION public.increment_fork_count IS
    'Atomically increment fork_count on a shared strategy and total_copies on strategy_stats';


-- ============================================================================
-- INCREMENT_FOLLOWER_COUNT
-- Atomically increment follower counts when a user starts copy-trading.
--
-- Usage: supabase.rpc('increment_follower_count', { strategy_id: '...' })
-- ============================================================================
CREATE OR REPLACE FUNCTION public.increment_follower_count(strategy_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    -- Update strategy_stats
    UPDATE public.strategy_stats
    SET total_followers = total_followers + 1
    WHERE strategy_stats.strategy_id = increment_follower_count.strategy_id;

    -- If no strategy_stats row exists yet, create one
    IF NOT FOUND THEN
        INSERT INTO public.strategy_stats (strategy_id, total_followers)
        VALUES (increment_follower_count.strategy_id, 1)
        ON CONFLICT (strategy_id) DO UPDATE
        SET total_followers = public.strategy_stats.total_followers + 1;
    END IF;

    -- Also update the trader_stats for the strategy owner
    UPDATE public.trader_stats
    SET total_followers = total_followers + 1
    WHERE user_id = (
        SELECT user_id FROM public.shared_strategies
        WHERE id = increment_follower_count.strategy_id
    )
    AND period = 'all';
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_follower_count(uuid) TO authenticated;

COMMENT ON FUNCTION public.increment_follower_count IS
    'Atomically increment follower count on strategy_stats and trader_stats when copy-trading starts';


-- ============================================================================
-- DECREMENT_FOLLOWER_COUNT
-- Atomically decrement follower counts when a user stops copy-trading.
-- Prevents going below zero.
--
-- Usage: supabase.rpc('decrement_follower_count', { strategy_id: '...' })
-- ============================================================================
CREATE OR REPLACE FUNCTION public.decrement_follower_count(strategy_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    -- Update strategy_stats (floor at 0)
    UPDATE public.strategy_stats
    SET total_followers = GREATEST(total_followers - 1, 0)
    WHERE strategy_stats.strategy_id = decrement_follower_count.strategy_id;

    -- Also update the trader_stats for the strategy owner (floor at 0)
    UPDATE public.trader_stats
    SET total_followers = GREATEST(total_followers - 1, 0)
    WHERE user_id = (
        SELECT user_id FROM public.shared_strategies
        WHERE id = decrement_follower_count.strategy_id
    )
    AND period = 'all';
END;
$$;

GRANT EXECUTE ON FUNCTION public.decrement_follower_count(uuid) TO authenticated;

COMMENT ON FUNCTION public.decrement_follower_count IS
    'Atomically decrement follower count on strategy_stats and trader_stats when copy-trading stops';


-- ============================================================================
-- HELPER: UPDATE_STRATEGY_LIKE_COUNT
-- Trigger function to keep strategies.like_count in sync with strategy_likes.
-- Fires after INSERT or DELETE on strategy_likes.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_strategy_like_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.strategies
        SET like_count = like_count + 1
        WHERE id = NEW.strategy_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.strategies
        SET like_count = GREATEST(like_count - 1, 0)
        WHERE id = OLD.strategy_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER trg_strategy_likes_count
    AFTER INSERT OR DELETE ON public.strategy_likes
    FOR EACH ROW
    EXECUTE FUNCTION public.update_strategy_like_count();

COMMENT ON FUNCTION public.update_strategy_like_count IS
    'Trigger function: keeps strategies.like_count in sync with strategy_likes';


-- ============================================================================
-- HELPER: UPDATE_STRATEGY_COPY_COUNT
-- Trigger function to keep strategies.copy_count in sync with strategy_copies.
-- Fires after INSERT on strategy_copies.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_strategy_copy_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    UPDATE public.strategies
    SET copy_count = copy_count + 1
    WHERE id = NEW.original_strategy_id;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_strategy_copies_count
    AFTER INSERT ON public.strategy_copies
    FOR EACH ROW
    EXECUTE FUNCTION public.update_strategy_copy_count();

COMMENT ON FUNCTION public.update_strategy_copy_count IS
    'Trigger function: increments strategies.copy_count on new copy';


-- ============================================================================
-- HELPER: UPDATE_STRATEGY_AVG_RATING
-- Trigger function to recalculate avg_rating in strategy_stats
-- after a rating is inserted or updated.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_strategy_avg_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_avg  numeric(3,2);
    v_count integer;
BEGIN
    SELECT AVG(rating), COUNT(*)
    INTO v_avg, v_count
    FROM public.strategy_ratings
    WHERE strategy_id = COALESCE(NEW.strategy_id, OLD.strategy_id);

    INSERT INTO public.strategy_stats (strategy_id, avg_rating, total_ratings)
    VALUES (COALESCE(NEW.strategy_id, OLD.strategy_id), COALESCE(v_avg, 0), COALESCE(v_count, 0))
    ON CONFLICT (strategy_id) DO UPDATE
    SET avg_rating = COALESCE(v_avg, 0),
        total_ratings = COALESCE(v_count, 0);

    RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_strategy_ratings_avg
    AFTER INSERT OR UPDATE OR DELETE ON public.strategy_ratings
    FOR EACH ROW
    EXECUTE FUNCTION public.update_strategy_avg_rating();

COMMENT ON FUNCTION public.update_strategy_avg_rating IS
    'Trigger function: recalculates avg_rating and total_ratings in strategy_stats';
