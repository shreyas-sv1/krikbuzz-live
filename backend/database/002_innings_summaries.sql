CREATE TABLE IF NOT EXISTS innings_summaries (
    id SERIAL PRIMARY KEY,

    match_id TEXT NOT NULL
        REFERENCES matches(id) ON DELETE CASCADE,

    cycle INTEGER NOT NULL,

    innings INTEGER NOT NULL,

    end_seq BIGINT NOT NULL,

    highlights JSONB NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (match_id, cycle, innings)
);