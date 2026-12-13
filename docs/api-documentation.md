# REST API

Base path: `/api/v1`. Success is `{ "data": ... }`; lists also return `{ "meta": { "page", "limit", "hasMore" } }`. Errors are `{ "error": { "code", "message", "fields"? } }`. `fields` contains safe Zod validation paths/messages. No raw database or provider errors are returned.

Except `/health`, send `Authorization: Bearer SUPABASE_ACCESS_TOKEN`. Except `/me` and `/onboarding`, also send `X-Organization-Id: ORGANIZATION_UUID`. The header selects a workspace; trusted membership determines access. Customer identities are derived from authenticated membership and linkage, not a supplied user ID. POST/PATCH bodies are strict JSON with unknown keys rejected.

List query parameters: `page` (zero based), `limit` (1–100), optional `status` for state-bearing resources. Search in the current UI filters the current page. Cross-customer and out-of-scope single records return 404. Missing session → 401; role/scope denial → 403; changed policy, duplicate conflict, stale version or already-decided approval → 409; unavailable data service → 503.

| Method | Route                       | Contract and access                                                                                                          |
| ------ | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| GET    | /health                     | Public liveness, service name, simulated payment mode                                                                        |
| GET    | /me                         | Verified user, self profile and active memberships                                                                           |
| POST   | /onboarding                 | `{name}`; creates one empty workspace for a user without active membership, or returns their existing workspace              |
| GET    | /dashboard/overview         | SQL aggregates scoped to organization or current customer                                                                    |
| GET    | /conversations              | Permitted conversation list                                                                                                  |
| POST   | /conversations              | `{customerId?}`; staff select a scoped customer, customers use their own identity                                            |
| GET    | /conversations/:id          | Scoped conversation                                                                                                          |
| GET    | /conversations/:id/messages | Scoped chronological history, up to 500 messages                                                                             |
| POST   | /conversations/:id/messages | `{message,requestId}`; atomic persistence + durable enqueue; 202 with run                                                    |
| GET    | /customers                  | Staff see their organization; customer sees only self                                                                        |
| POST   | /customers                  | Admin `{name,email,phone?}`                                                                                                  |
| GET    | /customers/:id              | Scoped customer                                                                                                              |
| GET    | /customers/:id/history      | Latest 100 orders, tickets, refunds and conversations per collection                                                         |
| GET    | /orders                     | Scoped mock-commerce orders                                                                                                  |
| GET    | /orders/:id                 | Scoped order detail                                                                                                          |
| GET    | /orders/:id/history         | Latest 100 refund and cancellation requests                                                                                  |
| GET    | /tickets                    | Scoped ticket list                                                                                                           |
| POST   | /tickets                    | `{customerId?,conversationId?,subject,description,category,priority}`; linked conversation must belong to the same customer  |
| GET    | /tickets/:id                | Scoped ticket                                                                                                                |
| PATCH  | /tickets/:id                | Staff `{status,resolutionNotes,assignedTo}`; assignee must be active staff in the organization                               |
| GET    | /refunds                    | Scoped simulated refund requests                                                                                             |
| POST   | /refunds                    | `{orderId,amountMinor,reason,damaged?,requestId}`; 202 durable run                                                           |
| GET    | /refunds/:id                | Scoped refund proposal, policy result and state                                                                              |
| GET    | /cancellations              | Scoped cancellation requests                                                                                                 |
| POST   | /cancellations              | `{orderId,reason,requestId}`; 202 durable run                                                                                |
| GET    | /cancellations/:id          | Scoped cancellation proposal                                                                                                 |
| GET    | /approvals                  | Staff queue, optional `status=pending`                                                                                       |
| GET    | /approvals/:id              | Staff evidence, exact proposal and decision record                                                                           |
| POST   | /approvals/:id/approve      | Admin `{reason}`; persists decision and wakes the durable workflow                                                           |
| POST   | /approvals/:id/reject       | Admin `{reason}`; persists rejection and wakes workflow                                                                      |
| GET    | /policies                   | Staff policies                                                                                                               |
| POST   | /policies                   | Admin `{name,rules,active,expectedVersion:0}`                                                                                |
| PATCH  | /policies/:id               | Admin `{name,rules,active,expectedVersion}`; full replacement of trusted rules                                               |
| GET    | /policies/:id/versions      | Admin saved snapshots                                                                                                        |
| GET    | /agent/runs                 | Scoped runs; customers see only their own                                                                                    |
| GET    | /agent/runs/:id             | Scoped workflow record                                                                                                       |
| GET    | /agent/runs/:id/events      | Staff sanitized event timeline, latest 100                                                                                   |
| GET    | /agent/runs/:id/checkpoint  | Staff next nodes, checkpoint ID/time and interrupt state; no raw checkpoint values                                           |
| POST   | /agent/runs/:id/retry       | Admin wake-up for unfinished runs; leases and retry budget still apply                                                       |
| GET    | /agent/tools                | Staff registry with input/output JSON schemas, availability and risk                                                         |
| GET    | /agent/evaluations          | Staff persisted scoped results                                                                                               |
| POST   | /agent/evaluations          | Admin `{}` runs and persists the deterministic policy/permission suite                                                       |
| GET    | /notifications              | Scoped persisted workflow outcomes                                                                                           |
| GET    | /settings                   | Organization identity, role and safe runtime capability description                                                          |
| PATCH  | /settings                   | Admin `{name}`                                                                                                               |
| PATCH  | /profile                    | Self `{fullName}`                                                                                                            |
| GET    | /settings/team              | Admin member UUIDs and roles                                                                                                 |
| POST   | /settings/team              | Admin `{userId,role,customerId?}`; existing verified user; customer email must match; self-role changes prohibited           |
| POST   | /storage/sign               | `{bucket,customerId?,filename,mode}`; organization/customer path is derived server-side; policy/report buckets require admin |

`amountMinor` is an integer number of paise: ₹2,000 = `200000`. Refunds must be positive and at most the eligible order value. `requestId` is a client-generated UUID retained across retries. Reusing it with changed input is a conflict. Sensitive execution has no public endpoint: only the controlled workflow calls the restricted RPC.

Example refund:

```json
{
  "orderId": "40000000-0000-4000-8000-000000000002",
  "amountMinor": 2500000,
  "reason": "Display arrived damaged",
  "damaged": true,
  "requestId": "72000000-0000-4000-8000-000000000001"
}
```

Rules contract:

```json
{
  "refundWindowDays": 30,
  "autoRefundLimitMinor": 500000,
  "damagedRequiresReview": false,
  "shippedCancellation": "deny",
  "cancellationRequiresApproval": false
}
```

The chat polls messages every 3 seconds; queues and traces poll every 3–5 seconds; dashboard aggregates refresh every 10 seconds. There are no WebSockets. Notification delivery is in-app persistence, not email or push delivery.
