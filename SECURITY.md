# Security

This repository contains synthetic sample data only. Never commit credentials, customer information, employer code, or proprietary configuration.

For a production deployment:

- Validate OIDC/JWT signatures against a trusted JWKS endpoint.
- Store secrets in a managed secret store.
- Enable TLS for PostgreSQL, Redis, Kafka, HTTP, and WebSocket traffic.
- Add rate limiting, dependency scanning, SAST, and container scanning.
- Report vulnerabilities privately to the repository owner rather than opening a public issue.
