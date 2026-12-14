# Architecture Notes

## Design goals

- Deliver case changes to connected clients in real time.
- Preserve an immutable audit stream for downstream consumers.
- Scale API instances horizontally by using Redis Pub/Sub.
- Prevent lost updates with optimistic concurrency control.
- Keep local development easy with an in-memory mode.

## Request flow

1. A client sends a GraphQL mutation with user and correlation headers.
2. The API validates authorization and input.
3. The repository persists the state change.
4. The cache is refreshed.
5. A real-time event is emitted locally and through Redis Pub/Sub.
6. The same domain event is published to Kafka/Redpanda.
7. The audit worker consumes the event idempotently and persists it.

## Production considerations

- Replace header-based demo authorization with OIDC/JWT verification and JWKS rotation.
- Use managed PostgreSQL, Redis, and Kafka with TLS and secret management.
- Add OpenTelemetry traces, Prometheus metrics, alerting, and dead-letter topics.
- Add schema compatibility controls and a transactional outbox for guaranteed event delivery.
- Apply rate limits, persisted GraphQL operations, and field-level authorization.
