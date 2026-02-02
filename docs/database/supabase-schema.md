# Supabase Database Schema

## Overview

NORTHSTAR uses Supabase for authentication and data persistence. This document describes the database schema and Row Level Security (RLS) policies.

## Entity Relationship Diagram

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│     profiles    │     │   strategies    │     │   watchlists    │
├─────────────────┤     ├─────────────────┤     ├─────────────────┤
│ id (FK users)   │◀────│ user_id         │     │ id              │
│ username        │     │ id              │     │ user_id ────────┼──┐
│ full_name       │     │ name            │     │ name            │  │
│ avatar_url      │     │ description     │     │ symbols[]       │  │
│ created_at      │     │ config          │     │ created_at      │  │
│ updated_at      │     │ is_public       │     └─────────────────┘  │
└─────────────────┘     │ created_at      │                          │
                        └─────────────────┘                          │
                                                                     │
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐  │
│     alerts      │     │ paper_sessions  │     │   auth.users    │  │
├─────────────────┤     ├─────────────────┤     ├─────────────────┤  │
│ id              │     │ id              │     │ id        ◀─────┼──┘
│ user_id         │     │ user_id         │     │ email           │
│ symbol          │     │ name            │     │ ...             │
│ type            │     │ config          │     └─────────────────┘
│ target_price    │     │ status          │
│ is_active       │     │ metrics         │
│ created_at      │     │ trades[]        │
└─────────────────┘     └─────────────────┘
```

## Tables

### profiles

User profile information extending Supabase auth.

```sql
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  username TEXT UNIQUE,
  full_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  preferences JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policy: Users can only read/write their own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);
```

**Preferences JSONB Schema:**
```javascript
{
  theme: 'dark' | 'light',
  defaultAssetClass: 'stocks' | 'crypto',
  defaultCapital: number,
  notifications: {
    email: boolean,
    push: boolean,
    priceAlerts: boolean
  }
}
```

### strategies

User-created trading strategies.

```sql
CREATE TABLE strategies (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  config JSONB NOT NULL,
  is_public BOOLEAN DEFAULT false,
  likes_count INTEGER DEFAULT 0,
  copies_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for user lookups
CREATE INDEX strategies_user_id_idx ON strategies(user_id);

-- Index for public strategies
CREATE INDEX strategies_public_idx ON strategies(is_public) WHERE is_public = true;

-- RLS Policies
CREATE POLICY "Users can view own strategies"
  ON strategies FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view public strategies"
  ON strategies FOR SELECT
  USING (is_public = true);

CREATE POLICY "Users can insert own strategies"
  ON strategies FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own strategies"
  ON strategies FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own strategies"
  ON strategies FOR DELETE
  USING (auth.uid() = user_id);
```

**Config JSONB Schema:**
```javascript
{
  // Strategy type
  type: 'rsi_momentum' | 'ma_crossover' | 'custom',

  // Custom strategy rules (if type === 'custom')
  rules: {
    entry: [...],
    exit: [...]
  },

  // Parameters
  parameters: {
    rsiPeriod: 14,
    rsiOversold: 30,
    rsiOverbought: 70,
    // ...
  },

  // Risk management
  riskManagement: {
    stopLoss: 0.05,
    takeProfit: 0.10,
    maxPositions: 5
  },

  // Backtest results (cached)
  lastBacktest: {
    totalReturn: 0.25,
    sharpeRatio: 1.5,
    maxDrawdown: 0.12,
    timestamp: '2024-01-01T00:00:00Z'
  }
}
```

### watchlists

User watchlists for tracking symbols.

```sql
CREATE TABLE watchlists (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  symbols TEXT[] NOT NULL DEFAULT '{}',
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure only one default watchlist per user
CREATE UNIQUE INDEX watchlists_default_idx
  ON watchlists(user_id)
  WHERE is_default = true;

-- RLS Policies
CREATE POLICY "Users can CRUD own watchlists"
  ON watchlists FOR ALL
  USING (auth.uid() = user_id);
```

### alerts

Price and condition alerts.

```sql
CREATE TABLE alerts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  symbol TEXT NOT NULL,
  type TEXT NOT NULL, -- 'price_above', 'price_below', 'percent_change', 'volume_spike'
  target_price DECIMAL,
  target_percent DECIMAL,
  is_active BOOLEAN DEFAULT true,
  triggered_at TIMESTAMPTZ,
  notification_sent BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for active alerts
CREATE INDEX alerts_active_idx ON alerts(is_active, symbol);

-- RLS Policies
CREATE POLICY "Users can CRUD own alerts"
  ON alerts FOR ALL
  USING (auth.uid() = user_id);
```

### paper_sessions

Paper trading session history.

```sql
CREATE TABLE paper_sessions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  name TEXT NOT NULL,
  strategy_id UUID REFERENCES strategies(id),
  config JSONB NOT NULL,
  status TEXT NOT NULL, -- 'running', 'paused', 'stopped'
  initial_capital DECIMAL NOT NULL,
  final_value DECIMAL,
  metrics JSONB DEFAULT '{}',
  trades JSONB[] DEFAULT '{}',
  equity_curve JSONB[] DEFAULT '{}',
  started_at TIMESTAMPTZ,
  stopped_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policies
CREATE POLICY "Users can CRUD own sessions"
  ON paper_sessions FOR ALL
  USING (auth.uid() = user_id);
```

**Metrics JSONB Schema:**
```javascript
{
  totalReturn: 0.25,
  totalReturnPercent: 25.0,
  winCount: 45,
  lossCount: 23,
  winRate: 0.66,
  maxDrawdown: 0.12,
  sharpeRatio: 1.5
}
```

### social_posts (Future)

Community posts for strategy sharing.

```sql
CREATE TABLE social_posts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  strategy_id UUID REFERENCES strategies(id),
  content TEXT NOT NULL,
  media_urls TEXT[],
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Full text search
CREATE INDEX social_posts_content_idx ON social_posts
  USING gin(to_tsvector('english', content));
```

## Service Layer

### Location: `src/services/supabase/`

```
supabase/
├── auth.js         # Authentication functions
├── profiles.js     # Profile CRUD operations
├── strategies.js   # Strategy CRUD operations
├── watchlists.js   # Watchlist operations
├── alerts.js       # Alert operations
└── index.js        # Supabase client setup
```

### Usage Examples

```javascript
// src/services/supabase/strategies.js

import { supabase } from './index'

export async function getUserStrategies(userId) {
  const { data, error } = await supabase
    .from('strategies')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function createStrategy(strategy) {
  const { data, error } = await supabase
    .from('strategies')
    .insert([strategy])
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateStrategy(id, updates) {
  const { data, error } = await supabase
    .from('strategies')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteStrategy(id) {
  const { error } = await supabase
    .from('strategies')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export async function getPublicStrategies(limit = 20, offset = 0) {
  const { data, error } = await supabase
    .from('strategies')
    .select(`
      *,
      profiles:user_id (username, avatar_url)
    `)
    .eq('is_public', true)
    .order('likes_count', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) throw error
  return data
}
```

## Authentication Flow

```
┌─────────────────────────────────────────────────────────────┐
│                   AUTHENTICATION FLOW                       │
└─────────────────────────────────────────────────────────────┘

1. User clicks "Sign In"
        │
        ▼
2. Supabase Auth UI / Custom Form
        │
        ├── Email/Password
        ├── Google OAuth
        └── GitHub OAuth
        │
        ▼
3. Supabase returns session
        │
        ▼
4. AuthContext stores session
        │
        ▼
5. Trigger: Create profile if new user
        │
        ▼
6. App loads user data
```

### AuthContext Integration

```javascript
// src/contexts/AuthContext.jsx

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  // ...
}
```

## Security Best Practices

1. **Row Level Security**: All tables have RLS enabled
2. **Foreign Keys**: Referential integrity enforced
3. **Input Validation**: Schema validation before insert
4. **API Keys**: Never expose `service_role` key to client
5. **Auth Guards**: Protected routes check auth state

## Migrations

Future migrations should be placed in:
`supabase/migrations/YYYYMMDDHHMMSS_description.sql`

```sql
-- Example migration
-- supabase/migrations/20240101000000_add_broker_connections.sql

CREATE TABLE broker_connections (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  broker_name TEXT NOT NULL,
  is_paper BOOLEAN DEFAULT true,
  connected_at TIMESTAMPTZ DEFAULT NOW(),
  last_sync_at TIMESTAMPTZ
);

ALTER TABLE broker_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can CRUD own connections"
  ON broker_connections FOR ALL
  USING (auth.uid() = user_id);
```
