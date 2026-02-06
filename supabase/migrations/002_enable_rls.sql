-- ============================================================================
-- NORTHSTAR v2 - Row Level Security & Policies
-- Migration 002: Enable RLS, create policies, add moddatetime triggers
-- ============================================================================


-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================
ALTER TABLE public.profiles               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategies             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategy_copies        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategy_likes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_strategy_likes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_strategy_copies   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paper_trading_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_strategies      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategy_stats         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategy_ratings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trader_stats           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trader_follows         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copy_trading           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copy_positions         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copy_trades            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copy_performance       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_events    ENABLE ROW LEVEL SECURITY;

-- Grant SELECT on public.users view (backed by profiles, inherits profiles RLS).
-- Views don't have RLS themselves; access is governed by the underlying table's policies.
GRANT SELECT ON public.users TO authenticated;
GRANT SELECT ON public.users TO anon;


-- ============================================================================
-- PROFILES POLICIES
-- Users can read any profile (public info). Only own profile is writable.
-- ============================================================================
CREATE POLICY profiles_select_own ON public.profiles
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY profiles_update_own ON public.profiles
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = id)
    WITH CHECK ((SELECT auth.uid()) = id);

-- Service role (webhooks, edge functions) can update any profile
CREATE POLICY profiles_service_role ON public.profiles
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);


-- ============================================================================
-- STRATEGIES POLICIES
-- Owner has full CRUD. Public strategies are readable by all authenticated users.
-- ============================================================================
CREATE POLICY strategies_select_own ON public.strategies
    FOR SELECT TO authenticated
    USING (
        (SELECT auth.uid()) = user_id
        OR (is_public = true AND deleted_at IS NULL)
    );

CREATE POLICY strategies_insert_own ON public.strategies
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY strategies_update_own ON public.strategies
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY strategies_delete_own ON public.strategies
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- STRATEGY_COPIES POLICIES
-- Owner of the copy record can read/insert.
-- ============================================================================
CREATE POLICY strategy_copies_select ON public.strategy_copies
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY strategy_copies_insert ON public.strategy_copies
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- STRATEGY_LIKES POLICIES
-- Users can like/unlike strategies. Likes are visible to the strategy owner.
-- ============================================================================
CREATE POLICY strategy_likes_select ON public.strategy_likes
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY strategy_likes_insert ON public.strategy_likes
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY strategy_likes_delete ON public.strategy_likes
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- USER_STRATEGY_LIKES POLICIES
-- Engagement-layer likes owned by user.
-- ============================================================================
CREATE POLICY user_strategy_likes_select ON public.user_strategy_likes
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY user_strategy_likes_insert ON public.user_strategy_likes
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY user_strategy_likes_delete ON public.user_strategy_likes
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- USER_STRATEGY_COPIES POLICIES
-- ============================================================================
CREATE POLICY user_strategy_copies_select ON public.user_strategy_copies
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY user_strategy_copies_insert ON public.user_strategy_copies
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- ALERTS POLICIES
-- Users can only CRUD their own alerts.
-- ============================================================================
CREATE POLICY alerts_select_own ON public.alerts
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY alerts_insert_own ON public.alerts
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY alerts_update_own ON public.alerts
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY alerts_delete_own ON public.alerts
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- PAPER_TRADING_SESSIONS POLICIES
-- Users can only CRUD their own sessions.
-- ============================================================================
CREATE POLICY paper_trading_select_own ON public.paper_trading_sessions
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY paper_trading_insert_own ON public.paper_trading_sessions
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY paper_trading_update_own ON public.paper_trading_sessions
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY paper_trading_delete_own ON public.paper_trading_sessions
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- SHARED_STRATEGIES POLICIES
-- Owner has full CRUD. Public + active strategies readable by all.
-- ============================================================================
CREATE POLICY shared_strategies_select ON public.shared_strategies
    FOR SELECT TO authenticated
    USING (
        (SELECT auth.uid()) = user_id
        OR (visibility = 'public' AND is_active = true)
    );

CREATE POLICY shared_strategies_insert ON public.shared_strategies
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY shared_strategies_update ON public.shared_strategies
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY shared_strategies_delete ON public.shared_strategies
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- STRATEGY_STATS POLICIES
-- Readable by all authenticated users (public leaderboard data).
-- Only service role can write (aggregation jobs).
-- ============================================================================
CREATE POLICY strategy_stats_select ON public.strategy_stats
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY strategy_stats_service_role ON public.strategy_stats
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);


-- ============================================================================
-- STRATEGY_RATINGS POLICIES
-- Users can read all ratings, create/update their own.
-- ============================================================================
CREATE POLICY strategy_ratings_select ON public.strategy_ratings
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY strategy_ratings_insert ON public.strategy_ratings
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY strategy_ratings_update ON public.strategy_ratings
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);


-- ============================================================================
-- TRADER_STATS POLICIES
-- Readable by all authenticated users (leaderboard). Service role writes.
-- ============================================================================
CREATE POLICY trader_stats_select ON public.trader_stats
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY trader_stats_service_role ON public.trader_stats
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);


-- ============================================================================
-- TRADER_FOLLOWS POLICIES
-- Users can follow/unfollow. All follows are readable (for follower counts).
-- ============================================================================
CREATE POLICY trader_follows_select ON public.trader_follows
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY trader_follows_insert ON public.trader_follows
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = follower_id);

CREATE POLICY trader_follows_delete ON public.trader_follows
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = follower_id);


-- ============================================================================
-- COPY_TRADING POLICIES
-- Follower owns the copy trading relationship.
-- ============================================================================
CREATE POLICY copy_trading_select ON public.copy_trading
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = follower_id);

CREATE POLICY copy_trading_insert ON public.copy_trading
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = follower_id);

CREATE POLICY copy_trading_update ON public.copy_trading
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = follower_id)
    WITH CHECK ((SELECT auth.uid()) = follower_id);


-- ============================================================================
-- COPY_POSITIONS POLICIES
-- ============================================================================
CREATE POLICY copy_positions_select ON public.copy_positions
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = follower_id);

CREATE POLICY copy_positions_insert ON public.copy_positions
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = follower_id);

CREATE POLICY copy_positions_update ON public.copy_positions
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = follower_id)
    WITH CHECK ((SELECT auth.uid()) = follower_id);

-- Service role can also update (for executor engine)
CREATE POLICY copy_positions_service_role ON public.copy_positions
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);


-- ============================================================================
-- COPY_TRADES POLICIES
-- ============================================================================
CREATE POLICY copy_trades_select ON public.copy_trades
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = follower_id);

CREATE POLICY copy_trades_insert ON public.copy_trades
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = follower_id);

-- Service role can also insert (for executor engine)
CREATE POLICY copy_trades_service_role ON public.copy_trades
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);


-- ============================================================================
-- COPY_PERFORMANCE POLICIES
-- ============================================================================
CREATE POLICY copy_performance_select ON public.copy_performance
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = follower_id);

CREATE POLICY copy_performance_insert ON public.copy_performance
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = follower_id);

CREATE POLICY copy_performance_update ON public.copy_performance
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = follower_id)
    WITH CHECK ((SELECT auth.uid()) = follower_id);

-- Service role for aggregation jobs
CREATE POLICY copy_performance_service_role ON public.copy_performance
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);


-- ============================================================================
-- SUBSCRIPTION_EVENTS POLICIES
-- Users can read their own events. Only service role can write (webhooks).
-- ============================================================================
CREATE POLICY subscription_events_select ON public.subscription_events
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY subscription_events_service_role ON public.subscription_events
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);


-- ============================================================================
-- MODDATETIME TRIGGERS
-- Automatically update the updated_at column on any row modification.
-- Uses the moddatetime extension enabled in 001_initial_schema.sql.
-- ============================================================================
CREATE TRIGGER set_updated_at_profiles
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_strategies
    BEFORE UPDATE ON public.strategies
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_strategy_copies
    BEFORE UPDATE ON public.strategy_copies
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_strategy_likes
    BEFORE UPDATE ON public.strategy_likes
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_user_strategy_likes
    BEFORE UPDATE ON public.user_strategy_likes
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_user_strategy_copies
    BEFORE UPDATE ON public.user_strategy_copies
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_alerts
    BEFORE UPDATE ON public.alerts
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_paper_trading_sessions
    BEFORE UPDATE ON public.paper_trading_sessions
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_shared_strategies
    BEFORE UPDATE ON public.shared_strategies
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_strategy_stats
    BEFORE UPDATE ON public.strategy_stats
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_strategy_ratings
    BEFORE UPDATE ON public.strategy_ratings
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_trader_stats
    BEFORE UPDATE ON public.trader_stats
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_trader_follows
    BEFORE UPDATE ON public.trader_follows
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_copy_trading
    BEFORE UPDATE ON public.copy_trading
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_copy_positions
    BEFORE UPDATE ON public.copy_positions
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_copy_trades
    BEFORE UPDATE ON public.copy_trades
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);

CREATE TRIGGER set_updated_at_copy_performance
    BEFORE UPDATE ON public.copy_performance
    FOR EACH ROW
    EXECUTE FUNCTION moddatetime(updated_at);
