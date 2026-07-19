CREATE TABLE IF NOT EXISTS cases (
  id UUID PRIMARY KEY,
  customer_reference VARCHAR(80) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(40) NOT NULL,
  priority VARCHAR(20) NOT NULL,
  assigned_to VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT cases_status_check CHECK (
    status IN ('OPEN', 'INVESTIGATING', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'CLOSED')
  ),
  CONSTRAINT cases_priority_check CHECK (
    priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
  )
);

CREATE INDEX IF NOT EXISTS cases_status_updated_idx
  ON cases (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS case_audit_events (
  id BIGSERIAL PRIMARY KEY,
  case_id UUID NOT NULL,
  event_type VARCHAR(60) NOT NULL,
  correlation_id UUID NOT NULL,
  payload JSONB NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (case_id, event_type, correlation_id)
);
