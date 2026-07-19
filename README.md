# Real-Time Case Management Platform

A production-inspired backend that demonstrates real-time GraphQL subscriptions, event-driven integration, caching, optimistic concurrency, and containerized infrastructure.

> Built as an original portfolio project using synthetic data. It contains no employer, client, or customer code.

## Why this project matters

Recruiters and engineering teams can quickly see experience with:

- **Node.js + TypeScript** service design
- **GraphQL queries, mutations, and WebSocket subscriptions**
- **PostgreSQL** persistence and optimistic concurrency
- **Redis** caching and cross-instance Pub/Sub
- **Kafka-compatible events** with Redpanda and an idempotent audit consumer
- **Authorization, validation, correlation IDs, structured logging, tests, Docker, and CI**

## Architecture

```mermaid
flowchart LR
  Client[Web or mobile client] -->|GraphQL HTTP| API[Node.js API]
  Client <-->|GraphQL WebSocket| API
  API --> Cache[(Redis cache)]
  API --> DB[(PostgreSQL)]
  API -->|Pub/Sub| Redis[(Redis)]
  API -->|Domain events| Kafka[(Kafka / Redpanda)]
  Kafka --> Worker[Audit worker]
  Worker --> Audit[(Audit event table)]
```

## Run the lightweight demo

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env
# Keep DATA_STORE=memory and remove/omit REDIS_URL and KAFKA_BROKERS
npm run dev
```

Open `http://localhost:4000/graphql`.

## Run the full stack

```bash
docker compose up -d
cp .env.example .env
npm install
npm run dev
```

In another terminal, start the audit consumer:

```bash
npm run worker:audit
```

## Try it

Use these headers for mutations:

```text
x-user-id: recruiter-demo
x-user-role: AGENT
x-correlation-id: 8c667a08-8b0e-49d1-90ec-52fe2ec93439
```

Create a case:

```graphql
mutation CreateCase {
  createCase(
    input: {
      customerReference: "CUST-1001"
      title: "Unrecognized card transaction"
      description: "Customer reported a transaction that needs investigation."
      priority: HIGH
      assignedTo: "operations-team"
    }
  ) {
    id
    status
    priority
    version
    updatedAt
  }
}
```

Subscribe to all updates:

```graphql
subscription WatchCaseUpdates {
  caseUpdated {
    eventType
    occurredAt
    correlationId
    case {
      id
      title
      status
      version
    }
  }
}
```

Update a case using the returned `id` and current `version`:

```graphql
mutation UpdateCase {
  updateCaseStatus(
    input: {
      id: "REPLACE_WITH_CASE_ID"
      status: INVESTIGATING
      assignedTo: "fraud-review-team"
      expectedVersion: 1
    }
  ) {
    id
    status
    assignedTo
    version
  }
}
```

## Reliability decisions

- **Optimistic concurrency:** an update succeeds only when `expectedVersion` matches the current record version.
- **Idempotent audit writes:** audit events use a unique business key to avoid duplicate persistence.
- **Cross-instance subscriptions:** Redis Pub/Sub relays updates among horizontally scaled API instances.
- **Graceful shutdown:** the API drains HTTP/WebSocket traffic and closes external connections.
- **Local-first developer experience:** memory mode runs without infrastructure; Docker Compose enables the complete architecture.

## Project structure

```text
src/
  cache/          Memory and Redis cache adapters
  domain/         Domain types
  events/         Real-time and Kafka event publishers
  graphql/        Schema and resolvers
  repository/     Memory and PostgreSQL repositories
  workers/        Kafka audit consumer
infra/postgres/   Database bootstrap SQL
tests/            Unit tests
```

## Validation

```bash
npm run check
```

This runs strict TypeScript checks, unit tests, and a production build.

## Suggested resume bullet

> Built a real-time, event-driven case management platform using Node.js, TypeScript, GraphQL subscriptions, PostgreSQL, Redis, and Kafka-compatible messaging; implemented optimistic concurrency, idempotent audit processing, structured logging, Dockerized infrastructure, and automated CI validation.

## Roadmap

- OIDC/JWT authentication with JWKS validation
- Transactional outbox and dead-letter topic
- OpenTelemetry tracing and Prometheus metrics
- React operations dashboard
- Kubernetes manifests and cloud deployment

## License

MIT
