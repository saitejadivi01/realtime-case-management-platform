# GraphQL API

Obtain a demo token locally: POST `/api/login` with JSON `{"role":"AGENT","password":"local-demo-only"}`. Include `Authorization: Bearer <token>` in HTTP requests and `{ "authorization": "Bearer <token>" }` in GraphQL WebSocket connection parameters. The API returns a valid UUID correlation ID in the HTTP response header. The following operations use the original case API names.

```graphql
query { cases(limit: 25) { id title status priority assignedTo version } }
```

```graphql
mutation { createCase(input:{customerReference:"CUST-900",title:"Synthetic card inquiry",description:"A synthetic report for the demo.",priority:HIGH}) { id status version } }
```

```graphql
mutation Update($id:ID!,$version:Int!) { updateCaseStatus(input:{id:$id,status:INVESTIGATING,expectedVersion:$version,assignedTo:"Fraud operations"}) {id status version} }
```

Omit assignedTo to retain it; pass null to clear it. Reload on a `CONFLICT` response. Status transitions are defined in `src/domain.ts`.

```graphql
subscription { caseUpdated { id eventType occurredAt case { id status version } } }
```

```graphql
query History($id:ID!) { caseHistory(id:$id) { id eventType actorId occurredAt case { version status } } }
```
