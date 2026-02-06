-- ============================================================================
-- NORTHSTAR v2 - Indexes
-- Migration 003: Create indexes for common query patterns
--
-- Principles applied:
--   - Index all foreign keys used in WHERE/JOIN clauses
--   - Composite indexes with equality columns first, then range columns
--   - Partial indexes for soft-delete patterns (WHERE deleted_at IS NULL)
--   - GIN indexes for JSONB containment queries
--   - Covering indexes where beneficial
-- ============================================================================


-- ============================================================================
-- PROFILES
-- ============================================================================

-- Stripe customer lookup (used by webhooks to find user by customer ID)
CREATE INDEX idx_profiles_stripe_customer_id
    ON public.profiles (stripe_customer_id)
    WHERE stripe_customer_id IS NOT NULL;

-- Username lookup (unique constraint already creates an index, but explicit for clarity)
-- Already has UNIQUE constraint which creates a unique index.

-- Subscription status for admin queries
CREATE INDEX idx_profiles_subscription_status
    ON public.profiles (subscription_status, plan);


-- ============================================================================
-- STRATEGIES
-- ============================================================================

-- User's strategies (excluding soft-deleted), ordered by updated_at
CREATE INDEX idx_strategies_user_id_active
    ON public.strategies (user_id, updated_at DESC)
    WHERE deleted_at IS NULL;

-- Public strategies browsing (excluding soft-deleted)
CREATE INDEX idx_strategies_public_active
    ON public.strategies (is_public, updated_at DESC)
    WHERE deleted_at IS NULL AND is_public = true;

-- Public strategies sorted by popularity metrics
CREATE INDEX idx_strategies_public_copy_count
    ON public.strategies (copy_count DESC)
    WHERE deleted_at IS NULL AND is_public = true;

CREATE INDEX idx_strategies_public_like_count
    ON public.strategies (like_count DESC)
    WHERE deleted_at IS NULL AND is_public = true;

-- Strategy type filter on public strategies
CREATE INDEX idx_strategies_type_public
    ON public.strategies (strategy_type, is_public)
    WHERE deleted_at IS NULL;

-- GIN index for JSONB definition queries (containment, key existence)
CREATE INDEX idx_strategies_definition_gin
    ON public.strategies USING gin (definition)
    WHERE definition IS NOT NULL;

-- Text search on name and description (for ilike queries)
CREATE INDEX idx_strategies_name_trgm
    ON public.strategies USING gin (name gin_trgm_ops);

CREATE INDEX idx_strategies_description_trgm
    ON public.strategies USING gin (description gin_trgm_ops);


-- ============================================================================
-- STRATEGY_COPIES
-- ============================================================================

-- Find copies by original strategy
CREATE INDEX idx_strategy_copies_original
    ON public.strategy_copies (original_strategy_id);

-- Find copies by user
CREATE INDEX idx_strategy_copies_user
    ON public.strategy_copies (user_id);


-- ============================================================================
-- STRATEGY_LIKES
-- ============================================================================
-- UNIQUE(user_id, strategy_id) already creates an index.
-- Additional index for counting likes per strategy.
CREATE INDEX idx_strategy_likes_strategy
    ON public.strategy_likes (strategy_id);


-- ============================================================================
-- USER_STRATEGY_LIKES
-- ============================================================================
-- UNIQUE(user_id, strategy_id) already creates an index.
CREATE INDEX idx_user_strategy_likes_strategy
    ON public.user_strategy_likes (strategy_id);


-- ============================================================================
-- USER_STRATEGY_COPIES
-- ============================================================================
CREATE INDEX idx_user_strategy_copies_user
    ON public.user_strategy_copies (user_id);

CREATE INDEX idx_user_strategy_copies_original
    ON public.user_strategy_copies (original_strategy_id);


-- ============================================================================
-- ALERTS
-- ============================================================================

-- User's active alerts
CREATE INDEX idx_alerts_user_active
    ON public.alerts (user_id, status)
    WHERE status = 'active';

-- Symbol lookup for active alerts (e.g., price engine checks)
CREATE INDEX idx_alerts_symbol_active
    ON public.alerts (symbol, status)
    WHERE status = 'active';

-- Expiration check
CREATE INDEX idx_alerts_expires_at
    ON public.alerts (expires_at)
    WHERE expires_at IS NOT NULL AND status = 'active';


-- ============================================================================
-- PAPER_TRADING_SESSIONS
-- ============================================================================

-- User's sessions by status
CREATE INDEX idx_paper_trading_user_status
    ON public.paper_trading_sessions (user_id, status);


-- ============================================================================
-- SHARED_STRATEGIES
-- ============================================================================

-- Public + active listing (main discovery query)
CREATE INDEX idx_shared_strategies_visibility_active
    ON public.shared_strategies (visibility, is_active, created_at DESC)
    WHERE visibility = 'public' AND is_active = true;

-- User's shared strategies
CREATE INDEX idx_shared_strategies_user
    ON public.shared_strategies (user_id, created_at DESC);

-- Category filter on public strategies
CREATE INDEX idx_shared_strategies_category
    ON public.shared_strategies (category, visibility)
    WHERE is_active = true;

-- Tags containment query (GIN for array @> operator)
CREATE INDEX idx_shared_strategies_tags_gin
    ON public.shared_strategies USING gin (tags);

-- Fork lineage
CREATE INDEX idx_shared_strategies_forked_from
    ON public.shared_strategies (forked_from)
    WHERE forked_from IS NOT NULL;

-- Text search on name and description
CREATE INDEX idx_shared_strategies_name_trgm
    ON public.shared_strategies USING gin (name gin_trgm_ops);

CREATE INDEX idx_shared_strategies_description_trgm
    ON public.shared_strategies USING gin (description gin_trgm_ops);


-- ============================================================================
-- STRATEGY_STATS
-- ============================================================================
-- UNIQUE(strategy_id) already creates an index.
-- Additional index for leaderboard sorting
CREATE INDEX idx_strategy_stats_total_return
    ON public.strategy_stats (total_return DESC);

CREATE INDEX idx_strategy_stats_avg_rating
    ON public.strategy_stats (avg_rating DESC);

CREATE INDEX idx_strategy_stats_total_followers
    ON public.strategy_stats (total_followers DESC);


-- ============================================================================
-- STRATEGY_RATINGS
-- ============================================================================
-- UNIQUE(strategy_id, user_id) already creates an index.
-- Index for fetching ratings per strategy ordered by recency
CREATE INDEX idx_strategy_ratings_strategy_recent
    ON public.strategy_ratings (strategy_id, created_at DESC);


-- ============================================================================
-- TRADER_STATS
-- ============================================================================
-- UNIQUE(user_id, period) already creates an index.

-- Leaderboard queries: period + metric columns
CREATE INDEX idx_trader_stats_period_return
    ON public.trader_stats (period, total_return DESC);

CREATE INDEX idx_trader_stats_period_sharpe
    ON public.trader_stats (period, sharpe_ratio DESC);

CREATE INDEX idx_trader_stats_period_winrate
    ON public.trader_stats (period, win_rate DESC);

CREATE INDEX idx_trader_stats_period_followers
    ON public.trader_stats (period, total_followers DESC);

CREATE INDEX idx_trader_stats_period_consistency
    ON public.trader_stats (period, consistency_score DESC);


-- ============================================================================
-- TRADER_FOLLOWS
-- ============================================================================
-- UNIQUE(follower_id, trader_id) already creates an index.

-- Find all followers of a trader (for follower count, notifications)
CREATE INDEX idx_trader_follows_trader
    ON public.trader_follows (trader_id);

-- Find who a user follows, ordered by recency
CREATE INDEX idx_trader_follows_follower_recent
    ON public.trader_follows (follower_id, created_at DESC);


-- ============================================================================
-- COPY_TRADING
-- ============================================================================

-- Follower's active/paused copies
CREATE INDEX idx_copy_trading_follower_status
    ON public.copy_trading (follower_id, status)
    WHERE status IN ('active', 'paused');

-- Strategy's active copiers (for signal broadcast)
CREATE INDEX idx_copy_trading_strategy_active
    ON public.copy_trading (strategy_id, status)
    WHERE status = 'active';

-- Check if already copying a specific strategy
CREATE INDEX idx_copy_trading_strategy_follower
    ON public.copy_trading (strategy_id, follower_id, status);


-- ============================================================================
-- COPY_POSITIONS
-- ============================================================================

-- Open positions for a copy relationship
CREATE INDEX idx_copy_positions_copy_open
    ON public.copy_positions (copy_id, status)
    WHERE status = 'open';

-- Follower's all positions
CREATE INDEX idx_copy_positions_follower
    ON public.copy_positions (follower_id, status);


-- ============================================================================
-- COPY_TRADES
-- ============================================================================

-- Trade history for a follower, ordered by execution time
CREATE INDEX idx_copy_trades_follower_recent
    ON public.copy_trades (follower_id, executed_at DESC);

-- Trade history for a specific copy relationship
CREATE INDEX idx_copy_trades_copy_recent
    ON public.copy_trades (copy_id, executed_at DESC);


-- ============================================================================
-- COPY_PERFORMANCE
-- ============================================================================
-- UNIQUE(copy_id) already creates an index.
-- Additional lookup by follower
CREATE INDEX idx_copy_performance_follower
    ON public.copy_performance (follower_id);


-- ============================================================================
-- SUBSCRIPTION_EVENTS
-- ============================================================================

-- User's subscription history
CREATE INDEX idx_subscription_events_user
    ON public.subscription_events (user_id, created_at DESC);

-- Event type for analytics
CREATE INDEX idx_subscription_events_type
    ON public.subscription_events (event_type, created_at DESC);


-- NOTE: pg_trgm extension is created in 001_initial_schema.sql
-- It is required for the gin_trgm_ops indexes above.
