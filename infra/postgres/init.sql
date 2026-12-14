CREATE TABLE IF NOT EXISTS case_records_v2 (
 id UUID PRIMARY KEY, status TEXT NOT NULL CHECK(status IN ('OPEN','INVESTIGATING','WAITING_FOR_CUSTOMER','RESOLVED','CLOSED')),
 version INTEGER NOT NULL CHECK(version>0), updated_at TIMESTAMPTZ NOT NULL, record JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS case_records_v2_updated_idx ON case_records_v2(updated_at DESC,id);
CREATE INDEX IF NOT EXISTS case_records_v2_status_idx ON case_records_v2(status,updated_at DESC);
CREATE TABLE IF NOT EXISTS case_history_v2 (
 id UUID PRIMARY KEY, case_id UUID NOT NULL REFERENCES case_records_v2(id), version INTEGER NOT NULL, event JSONB NOT NULL,
 UNIQUE(case_id,version)
);
CREATE TABLE IF NOT EXISTS case_event_receipts_v2 (
 event_id UUID PRIMARY KEY, case_id UUID NOT NULL, version INTEGER NOT NULL, received_at TIMESTAMPTZ DEFAULT NOW()
);
