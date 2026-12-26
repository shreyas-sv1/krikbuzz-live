BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS ai_requests (
    id BIGSERIAL PRIMARY KEY,
    purpose TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE ai_requests
    DROP CONSTRAINT IF EXISTS ai_requests_purpose_check,
    ADD CONSTRAINT ai_requests_purpose_check
        CHECK (
            purpose IN (
                'commentary',
                'summary',
                'interactive',
                'moderation'
            )
        );

CREATE INDEX IF NOT EXISTS idx_ai_requests_created_at
    ON ai_requests (created_at);

COMMIT;