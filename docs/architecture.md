# Architecture decisions

## Modular service instead of microservices
A single deployable API provides a simple transaction boundary. Repository, cache, authentication, and event adapters are separate so that infrastructure is replaceable. The Kafka receipt worker is a separate process.

## Concurrency and audit
The caller supplies `expectedVersion`. A service-side check provides useful errors and the SQL compare-and-set predicate is authoritative against races. The history event is inserted in the same transaction, keyed uniquely by case and version. The memory adapter performs the compare-and-set synchronously before returning its promise.

## Event delivery
Local listeners receive committed events, Redis relays to other instances, and Kafka receives the same stable event ID. The receipt worker uses `ON CONFLICT DO NOTHING` on that ID. Events are best effort: a process crash after commit and before publication can lose external notifications. A transactional outbox with a relay and retries is the next step. The dashboard polls as a recovery path. Subscription queues are capped; slow subscriber streams terminate instead of accumulating unlimited events.

## Caching
Only individual-case reads use Redis. List reads and update checks go directly to the source of truth. Cache writes compare versions to reduce stale overwrites; entries expire after 30 seconds. Redis failure does not undo a committed write. The cache cannot provide strict read-after-write consistency during an outage.

## Auth
JWTs are signed with HS256, verified for issuer, audience, expiry and role. Demo tokens expire after one hour and are held in browser memory, not local storage. HTTP and WebSocket contexts verify tokens; a long-lived subscription established before expiration is not continuously revalidated, so this needs session expiry enforcement for production. All authenticated roles can read all demo cases; there is no tenant/resource isolation. Demo role selection is not identity proof. `DEMO_MODE=false` disables local token issuance; replace it with a real OIDC integration before deployment.

## Schema and migrations
The v2 PostgreSQL schema uses new tables and a new Compose project volume to avoid destructively editing v1. JSONB snapshots keep full case and event data together, while explicit columns enable version checks and indexed sorting/filtering. Use versioned migrations and a tested data migration before upgrading a populated v1 environment.
