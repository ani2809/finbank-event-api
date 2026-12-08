
CREATE TABLE transaction_outbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    transaction_id UUID NOT NULL UNIQUE
        REFERENCES transactions(id),

    topic VARCHAR(100) NOT NULL DEFAULT 'banking.transactions',

    payload JSONB NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'PUBLISHED')),

    attempts INTEGER NOT NULL DEFAULT 0,

    last_error TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    published_at TIMESTAMPTZ
);

CREATE INDEX idx_transaction_outbox_pending
    ON transaction_outbox (created_at)
    WHERE status = 'PENDING';
