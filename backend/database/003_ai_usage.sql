CREATE TABLE IF NOT EXISTS ai_requests (
    id BIGSERIAL PRIMARY KEY,

    purpose TEXT NOT NULL CHECK (
        purpose IN (
            'commentary',
            'summary',
            'interactive'
        )
    ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_requests_created_at
ON ai_requests (created_at);