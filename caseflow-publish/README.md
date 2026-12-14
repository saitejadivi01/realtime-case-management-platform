# CaseFlow — Real-Time Case Management Platform

A full-stack, production-inspired operations console for triaging synthetic customer cases. Built to demonstrate TypeScript full-stack engineering, distributed systems trade-offs, and reliable concurrent updates.

**React · Material UI · Apollo Client · Node.js · GraphQL · PostgreSQL · Redis · Kafka-compatible messaging**

## What it does

- Responsive dashboard with case counts, search, status and priority filters, and light/dark modes.
- Create cases, assign or unassign an owner, and move cases through validated status transitions.
- GraphQL subscriptions trigger live refreshes across open dashboards; periodic polling provides a fallback.
- Signed short-lived JWTs protect HTTP and WebSocket GraphQL requests; viewer role is read-only.
- Optimistic concurrency prevents lost updates. Case changes and their history are committed together in PostgreSQL.
- Redis cache uses version-aware writes; Redis Pub/Sub fans out notifications. Kafka-compatible events are consumed by a worker that deduplicates receipt IDs.

> This is a local portfolio demo using synthetic data. The demo login intentionally lets a local user select a role with a shared password; it is not an enterprise identity provider. Do not expose it to the internet. No employer code or data is included.

## Quick start (no Docker)

Install Node.js 22+ and npm. From the repository root:

```bash
npm install
cp .env.example .env
npm run dev
```

Open **http://localhost:5173**. Select **Agent** and enter the local demo password `local-demo-only`. Four sample cases are seeded automatically. Data is reset on restart in memory mode.

The API runs at http://localhost:4000/graphql and health at http://localhost:4000/health. The frontend development proxy routes both HTTP and WebSocket traffic to the API. Keep port 4000 for this setup. In production-build mode, the API serves the compiled frontend at port 4000:

```bash
npm run build
npm start
```

The first `npm install` generates `package-lock.json`. Review and commit it. Subsequent installs should use `npm ci`. The old repository lockfile must not be reused; dependencies have changed. The archive deliberately has no generated lockfile because external package installation was unavailable during packaging.

## Full infrastructure mode

Run all services in Docker Desktop:

```bash
cp .env.full.example .env
docker compose --profile app up --build -d
```

Open **http://localhost:4000** and sign in with the same demo credentials. The app and infrastructure ports are bound to loopback. Docker Compose uses a fresh named project and schema; v1 records are not automatically migrated.

Alternatively run infrastructure only (`docker compose up -d --wait`), copy `.env.full.example` to `.env`, then use `npm run dev` and start `npm run worker:audit` in a second terminal. Do not run both the Docker app and local API simultaneously.

Stop services with `docker compose --profile app down`. Do not add `-v` unless you intend to erase demo database contents.

## Architecture

```mermaid
flowchart LR
    UI[React / Apollo Client] <-->|HTTP and WebSocket| API[GraphQL API / signed JWT]
    API --> S[Case service]
    S -->|atomic update and history| DB[(PostgreSQL)]
    S -->|version-aware cache| R[(Redis)]
    S -->|after commit| E[Event bus]
    E -->|Pub/Sub| R
    E -->|case events| K[Kafka / Redpanda]
    K --> W[Receipt worker]
    W -->|deduplicated receipts| DB
```

The memory adapter supports the same service contract without external systems. The PostgreSQL adapter stores typed case fields in a JSONB snapshot with indexed status and version columns. An update uses the caller's expected version in its SQL predicate, and inserts the history event in the same transaction. See [architecture notes](docs/architecture.md).

## Try it in two browser windows

1. Sign in as Agent in one window and Viewer in another.
2. Create a critical case. The viewer should see it without manually refreshing.
3. Open the case details, change status to Investigating, and assign a team.
4. Clear the assignment to unassign it. Review the activity timeline.
5. Try writing with a viewer account: the UI disables mutations and the service rejects them.
6. Close the case. Closed cases cannot transition again.

## Quality checks

```bash
npm run check
bash scripts/smoke.sh
```

GitHub Actions performs installation, type checking, unit tests, build and an authenticated HTTP smoke test. Tests cover domain transitions, stale versions, concurrent writes, explicit unassignment, read-only roles, signed token verification, notification failure handling and subscriptions. See [verification](docs/verification.md) for checks actually performed when packaging this version.

## Repository layout

```text
frontend/              React dashboard, Vite configuration
src/                   GraphQL API, auth, domain, service and adapters
infra/postgres/        PostgreSQL schema bootstrap
scripts/               HTTP smoke check
.github/workflows/     CI
tests/                 Unit and service tests
docs/                  Architecture, API, verification and security notes
```

## Production-readiness boundaries

This is a demonstration, not a production deployment. Use an external OIDC identity provider, authorization by tenant/resource, rate limiting, TLS and managed secrets before any real use. Audit history is transactional; cross-instance WebSocket notifications and Kafka publication are best effort after commit, not an outbox or guaranteed delivery mechanism. Cache data can be stale during failures until the short TTL expires. Metrics and filtering refer to the latest 100 loaded cases, not global analytics. Dependency security scanning, load testing, browser E2E tests, migrations from v1, and cloud deployment are future work.

License: MIT (existing project license terms preserved; see LICENSE).
