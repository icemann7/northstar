-- ============================================================================
-- NORTHSTAR v2 - Initial Schema
-- Migration 001: Create all tables
--
-- Tables discovered from codebase analysis:
--   profiles, strategies, strategy_copies, strategy_likes,
--   user_strategy_likes, user_strategy_copies, alerts,
--   paper_trading_sessions, shared_strategies, strategy_stats,
--   strategy_ratings, trader_stats, trader_follows, copy_trading,
--   copy_positions, copy_trades, copy_performance, subscription_events
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";    -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "moddatetime"; -- auto updated_at triggers
CREATE EXTENSION IF NOT EXISTS "pg_trgm";     -- trigram indexes for text search


-- ============================================================================
-- 1. PROFILES
-- Linked 1:1 with auth.users. Created automatically via trigger on signup.
-- Also stores Stripe billing fields.
-- ============================================================================
CREATE TABLE public.profiles (
    id              uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name    text,
    username        text UNIQUE,
    avatar_url      text,
    bio             text,

    -- Stripe / subscription fields
    plan                      text NOT NULL DEFAULT 'free',
    subscription_status       text NOT NULL DEFAULT 'inactive',
    subscription_id           text,
    subscription_period_end   timestamptz,
    stripe_customer_id        text UNIQUE,

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.profiles IS 'User profiles, linked 1:1 with auth.users';


-- ============================================================================
-- 2. STRATEGIES
-- User-owned trading strategies (visual rule-based or code-based).
-- Supports soft delete via deleted_at.
-- ============================================================================
CREATE TABLE public.strategies (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name            text NOT NULL,
    description     text NOT NULL DEFAULT '',
    strategy_type   text NOT NULL DEFAULT 'visual'
                        CHECK (strategy_type IN ('visual', 'code')),
    definition      jsonb,          -- visual strategy rules (entryRules, exitRules, positionSizing, performance)
    code            text,           -- code strategy source
    is_public       boolean NOT NULL DEFAULT false,
    published_at    timestamptz,
    copy_count      integer NOT NULL DEFAULT 0,
    like_count      integer NOT NULL DEFAULT 0,

    deleted_at      timestamptz,    -- soft delete
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.strategies IS 'User-owned trading strategies (visual or code)';


-- ============================================================================
-- 3. STRATEGY_COPIES
-- Tracks when a user copies another user''s strategy.
-- ============================================================================
CREATE TABLE public.strategy_copies (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    original_strategy_id  uuid NOT NULL REFERENCES public.strategies(id) ON DELETE CASCADE,
    copied_strategy_id    uuid NOT NULL REFERENCES public.strategies(id) ON DELETE CASCADE,
    user_id               uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.strategy_copies IS 'Tracks strategy copy relationships';


-- ============================================================================
-- 4. STRATEGY_LIKES
-- User likes on strategies (used by strategies.js service).
-- ============================================================================
CREATE TABLE public.strategy_likes (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    strategy_id     uuid NOT NULL REFERENCES public.strategies(id) ON DELETE CASCADE,

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    UNIQUE (user_id, strategy_id)
);

COMMENT ON TABLE public.strategy_likes IS 'User likes on strategies';


-- ============================================================================
-- 5. USER_STRATEGY_LIKES
-- Engagement-layer likes (used by strategyEngagement.js for offline+cloud sync).
-- ============================================================================
CREATE TABLE public.user_strategy_likes (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    strategy_id     uuid NOT NULL REFERENCES public.strategies(id) ON DELETE CASCADE,

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    UNIQUE (user_id, strategy_id)
);

COMMENT ON TABLE public.user_strategy_likes IS 'Engagement-layer likes with offline sync support';


-- ============================================================================
-- 6. USER_STRATEGY_COPIES
-- Engagement-layer copy records (used by strategyEngagement.js).
-- ============================================================================
CREATE TABLE public.user_strategy_copies (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id               uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    original_strategy_id  uuid NOT NULL REFERENCES public.strategies(id) ON DELETE CASCADE,
    copied_strategy_id    uuid REFERENCES public.strategies(id) ON DELETE SET NULL,

    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.user_strategy_copies IS 'Engagement-layer copy tracking';


-- ============================================================================
-- 7. ALERTS
-- Price / indicator alerts migrated from localStorage.
-- ============================================================================
CREATE TABLE public.alerts (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    symbol                  text NOT NULL,
    alert_type              text NOT NULL,
    status                  text NOT NULL DEFAULT 'active'
                                CHECK (status IN ('active', 'triggered', 'expired', 'disabled')),
    priority                text NOT NULL DEFAULT 'medium'
                                CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    params                  jsonb NOT NULL DEFAULT '{}',
    notification_channels   text[] NOT NULL DEFAULT ARRAY['in_app', 'browser'],
    expires_at              timestamptz,
    triggered_at            timestamptz,

    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.alerts IS 'User price and indicator alerts';


-- ============================================================================
-- 8. PAPER_TRADING_SESSIONS
-- Paper (simulated) trading sessions.
-- ============================================================================
CREATE TABLE public.paper_trading_sessions (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name            text NOT NULL,
    symbols         text[] NOT NULL DEFAULT '{}',
    initial_capital numeric(18,2) NOT NULL DEFAULT 100000,
    status          text NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'paused', 'completed')),
    portfolio       jsonb NOT NULL DEFAULT '{}',
    trades          jsonb NOT NULL DEFAULT '[]',
    equity_curve    jsonb NOT NULL DEFAULT '[]',
    metrics         jsonb NOT NULL DEFAULT '{}',

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.paper_trading_sessions IS 'Paper (simulated) trading sessions';


-- ============================================================================
-- 9. SHARED_STRATEGIES
-- Community-shared strategies with richer metadata (social layer).
-- ============================================================================
CREATE TABLE public.shared_strategies (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name            text NOT NULL,
    description     text NOT NULL DEFAULT '',
    strategy_code   text,
    language        text NOT NULL DEFAULT 'javascript',
    category        text,
    visibility      text NOT NULL DEFAULT 'public'
                        CHECK (visibility IN ('public', 'private', 'followers')),
    tags            text[] NOT NULL DEFAULT '{}',
    backtest_results jsonb,
    forked_from     uuid REFERENCES public.shared_strategies(id) ON DELETE SET NULL,
    fork_count      integer NOT NULL DEFAULT 0,
    is_active       boolean NOT NULL DEFAULT true,

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.shared_strategies IS 'Community-shared strategies (social marketplace)';


-- ============================================================================
-- 10. STRATEGY_STATS
-- Aggregated statistics for shared strategies (read-heavy, updated periodically).
-- ============================================================================
CREATE TABLE public.strategy_stats (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    strategy_id       uuid NOT NULL UNIQUE REFERENCES public.shared_strategies(id) ON DELETE CASCADE,
    total_followers   integer NOT NULL DEFAULT 0,
    total_copies      integer NOT NULL DEFAULT 0,
    avg_rating        numeric(3,2) NOT NULL DEFAULT 0,
    total_ratings     integer NOT NULL DEFAULT 0,
    monthly_return    numeric(10,4) NOT NULL DEFAULT 0,
    total_return      numeric(10,4) NOT NULL DEFAULT 0,

    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.strategy_stats IS 'Aggregated stats for shared strategies';


-- ============================================================================
-- 11. STRATEGY_RATINGS
-- User ratings and reviews on shared strategies.
-- ============================================================================
CREATE TABLE public.strategy_ratings (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    strategy_id     uuid NOT NULL REFERENCES public.shared_strategies(id) ON DELETE CASCADE,
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    rating          integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review          text NOT NULL DEFAULT '',

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    UNIQUE (strategy_id, user_id)
);

COMMENT ON TABLE public.strategy_ratings IS 'User ratings and reviews for shared strategies';


-- ============================================================================
-- 12. TRADER_STATS
-- Leaderboard statistics per trader per time period.
-- ============================================================================
CREATE TABLE public.trader_stats (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    period            text NOT NULL DEFAULT 'all'
                          CHECK (period IN ('1d', '1w', '1m', '3m', '1y', 'all')),
    total_return      numeric(12,4) NOT NULL DEFAULT 0,
    sharpe_ratio      numeric(8,4) NOT NULL DEFAULT 0,
    win_rate          numeric(6,2) NOT NULL DEFAULT 0,
    total_followers   integer NOT NULL DEFAULT 0,
    consistency_score numeric(6,2) NOT NULL DEFAULT 0,
    total_trades      integer NOT NULL DEFAULT 0,

    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),

    UNIQUE (user_id, period)
);

COMMENT ON TABLE public.trader_stats IS 'Leaderboard stats per trader per time period';


-- ============================================================================
-- 13. TRADER_FOLLOWS
-- Follower/following relationships between traders.
-- ============================================================================
CREATE TABLE public.trader_follows (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    follower_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    trader_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    UNIQUE (follower_id, trader_id),
    CHECK (follower_id <> trader_id)
);

COMMENT ON TABLE public.trader_follows IS 'Trader follow relationships';


-- ============================================================================
-- 14. COPY_TRADING
-- Active copy-trading relationships between a follower and a shared strategy.
-- ============================================================================
CREATE TABLE public.copy_trading (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    strategy_id         uuid NOT NULL REFERENCES public.shared_strategies(id) ON DELETE CASCADE,
    follower_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    mode                text NOT NULL DEFAULT 'percentage'
                            CHECK (mode IN ('fixed_amount', 'percentage', 'proportional', 'custom')),
    allocation          numeric(8,2) NOT NULL DEFAULT 10,
    max_position_size   numeric(8,2) NOT NULL DEFAULT 25,
    stop_loss_percent   numeric(8,2),
    take_profit_percent numeric(8,2),
    exclude_symbols     text[] NOT NULL DEFAULT '{}',
    broker_account_id   text,
    status              text NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'paused', 'stopped')),
    stopped_at          timestamptz,

    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.copy_trading IS 'Copy trading relationships between followers and strategies';


-- ============================================================================
-- 15. COPY_POSITIONS
-- Individual positions opened via copy trading.
-- ============================================================================
CREATE TABLE public.copy_positions (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    copy_id         uuid NOT NULL REFERENCES public.copy_trading(id) ON DELETE CASCADE,
    follower_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    symbol          text NOT NULL,
    side            text NOT NULL CHECK (side IN ('long', 'short')),
    quantity        numeric(18,8) NOT NULL,
    entry_price     numeric(18,8) NOT NULL,
    current_price   numeric(18,8),
    status          text NOT NULL DEFAULT 'open'
                        CHECK (status IN ('open', 'closed', 'pending_close')),
    pnl             numeric(18,4),
    opened_at       timestamptz NOT NULL DEFAULT now(),
    closed_at       timestamptz,

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.copy_positions IS 'Positions opened via copy trading';


-- ============================================================================
-- 16. COPY_TRADES
-- Historical trade log for copy trading.
-- ============================================================================
CREATE TABLE public.copy_trades (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    copy_id         uuid NOT NULL REFERENCES public.copy_trading(id) ON DELETE CASCADE,
    follower_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    symbol          text NOT NULL,
    side            text NOT NULL CHECK (side IN ('buy', 'sell')),
    quantity        numeric(18,8) NOT NULL,
    price           numeric(18,8) NOT NULL,
    pnl             numeric(18,4),
    executed_at     timestamptz NOT NULL DEFAULT now(),

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.copy_trades IS 'Historical trade log for copy trading';


-- ============================================================================
-- 17. COPY_PERFORMANCE
-- Aggregated performance metrics for a copy trading relationship.
-- ============================================================================
CREATE TABLE public.copy_performance (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    copy_id         uuid NOT NULL UNIQUE REFERENCES public.copy_trading(id) ON DELETE CASCADE,
    follower_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    total_pnl       numeric(18,4) NOT NULL DEFAULT 0,
    total_trades    integer NOT NULL DEFAULT 0,
    win_rate        numeric(6,2) NOT NULL DEFAULT 0,
    avg_return      numeric(10,4) NOT NULL DEFAULT 0,

    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.copy_performance IS 'Performance summary for copy trading relationships';


-- ============================================================================
-- 18. SUBSCRIPTION_EVENTS
-- Audit log for Stripe subscription lifecycle events.
-- ============================================================================
CREATE TABLE public.subscription_events (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    event_type      text NOT NULL,
    to_plan         text,
    stripe_event_id text,
    metadata        jsonb NOT NULL DEFAULT '{}',

    created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.subscription_events IS 'Audit log for Stripe subscription events';


-- ============================================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- Trigger that inserts a profile row when a new auth.users row is created.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, display_name, avatar_url)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'display_name', NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NULL)
    );
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();


-- ============================================================================
-- PUBLIC USERS VIEW
-- Several social features (leaderboard, strategy sharing, ratings) reference
-- a "users" table via Supabase relation syntax: user:users(id, username, avatar_url).
-- Since auth.users is not directly accessible via PostgREST, we expose the
-- needed fields through a view backed by profiles.
-- ============================================================================
CREATE OR REPLACE VIEW public.users AS
SELECT
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.bio,
    p.created_at
FROM public.profiles p;
