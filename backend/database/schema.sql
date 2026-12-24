-- 1. Users table

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(10) NOT NULL DEFAULT 'fan'
        CHECK (role IN ('fan', 'admin')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Matches table

CREATE TABLE IF NOT EXISTS matches (
    id VARCHAR(50) PRIMARY KEY,
    team_one VARCHAR(100) NOT NULL,
    team_two VARCHAR(100) NOT NULL,
    current_innings INTEGER DEFAULT 1,
    cycle INTEGER DEFAULT 1,
    runs INTEGER DEFAULT 0,
    wickets INTEGER DEFAULT 0,
    legal_balls INTEGER DEFAULT 0,
    last_seq INTEGER DEFAULT 0,
    target INTEGER,
    status VARCHAR(20) DEFAULT 'live',
    engine_state JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Balls table

CREATE TABLE IF NOT EXISTS balls (
    id SERIAL PRIMARY KEY,
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),
    seq INTEGER NOT NULL CHECK (seq > 0),
    cycle INTEGER NOT NULL,
    innings INTEGER NOT NULL,
    over_number INTEGER NOT NULL,
    batter VARCHAR(100) NOT NULL,
    bowler VARCHAR(100) NOT NULL,
    batter_runs INTEGER NOT NULL DEFAULT 0,
    extras INTEGER NOT NULL DEFAULT 0,
    extras_type VARCHAR(20),
    total_runs INTEGER NOT NULL DEFAULT 0,
    is_wicket BOOLEAN DEFAULT FALSE,
    is_legal BOOLEAN DEFAULT TRUE,
    score JSONB NOT NULL,
    commentary TEXT,
    commentary_status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (match_id, seq)
);

-- 4. Predictions table

CREATE TABLE IF NOT EXISTS predictions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),
    cycle INTEGER NOT NULL,
    innings INTEGER NOT NULL,
    over_number INTEGER NOT NULL,
    bucket VARCHAR(10) NOT NULL
        CHECK (bucket IN ('0-5', '6-10', '11+')),
    points INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, match_id, cycle, innings, over_number)
);

-- 5. Fan chat table

CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),
    text VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for faster queries

CREATE INDEX IF NOT EXISTS idx_predictions_over
ON predictions(match_id, cycle, innings, over_number);

CREATE INDEX IF NOT EXISTS idx_chat_match
ON chat_messages(match_id, created_at);

CREATE INDEX IF NOT EXISTS idx_chat_rate_limit
ON chat_messages(user_id, created_at);

CREATE INDEX IF NOT EXISTS idx_chat_rate_limit
ON chat_messages(user_id, created_at);

CREATE TABLE IF NOT EXISTS push_subscriptions (
    id BIGSERIAL PRIMARY KEY,

    user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    match_id TEXT NOT NULL
        REFERENCES matches(id) ON DELETE CASCADE,

    endpoint TEXT NOT NULL,

    p256dh TEXT NOT NULL,

    auth TEXT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (match_id, endpoint)
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_match
ON push_subscriptions(match_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
ON push_subscriptions(user_id);

CREATE TABLE IF NOT EXISTS push_notification_events (
    match_id TEXT NOT NULL
        REFERENCES matches(id) ON DELETE CASCADE,

    seq INTEGER NOT NULL,

    kind TEXT NOT NULL CHECK (
        kind IN (
            'wicket',
            'half_century',
            'century',
            'five_wickets'
        )
    ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (match_id, seq, kind)
);

CREATE INDEX IF NOT EXISTS idx_balls_batter_milestones
ON balls(match_id, cycle, innings, batter, seq);

CREATE INDEX IF NOT EXISTS idx_balls_bowler_milestones
ON balls(match_id, cycle, innings, bowler, seq)
WHERE is_wicket = TRUE;