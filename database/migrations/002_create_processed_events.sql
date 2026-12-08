
CREATE TABLE processed_events (
    transaction_id UUID PRIMARY KEY,

    topic VARCHAR(100) NOT NULL,

    processed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
