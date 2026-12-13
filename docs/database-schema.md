# Database schema

All organization-owned tables carry `organization_id`. Composite foreign keys prevent orders, conversations, runs, and operations from referencing customers/resources in another organization. Money is positive `bigint` minor units, bounded to JavaScript-safe values; INR is the supported commerce currency. One final refund per order is an explicit V1 constraint.

| Relation                  | Purpose and relationships                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| organizations             | Workspace name, slug, settings, timestamps                                                                           |
| profiles                  | User display identity referencing `auth.users`                                                                       |
| organization_members      | Unique organization/user membership, trusted role, active/suspended status                                           |
| customers                 | Commerce identity, optional linked Auth user, unique org/email and org/user                                          |
| products                  | Mock products and organization-scoped SKUs/prices                                                                    |
| orders                    | Customer order number, value, currency, payment and fulfillment state, recorded delivery/tracking                    |
| order_items               | Product quantities and integer unit prices tied to an order                                                          |
| conversations             | Customer support thread, status, channel, optional staff assignment                                                  |
| messages                  | Conversation messages; unique per-conversation request keys prevent replayed customer/agent message inserts          |
| support_tickets           | Priority, category, state, assignment, resolution notes; unique workflow origin for replay-safe agent creation       |
| policies                  | Current structured operations policy, version, active flag, creator                                                  |
| policy_versions           | Saved policy snapshots, actor, timestamp and unique policy/version                                                   |
| agent_runs                | Durable workflow request and queue entry, actor, input, state, provider/usage, lease and retry budget                |
| operation_requests        | Canonical refund/cancellation proposal, exact structured action, deterministic decision, workflow, amount and status |
| refund_requests           | Security-invoker view of refund `operation_requests`; avoids a second mutable source of proposal state               |
| cancellation_requests     | Security-invoker view of cancellation `operation_requests`                                                           |
| approval_requests         | Exact proposal and policy snapshot, workflow/operation, decision actor, reason and time                              |
| refund_transactions       | Simulated refund receipt; unique order and operation constraints                                                     |
| cancellation_records      | Executed mock cancellations, unique order and operation                                                              |
| idempotency_keys          | Committed operation results; unique org/key and org/action/resource                                                  |
| agent_events              | State/tool/execution events, sanitized summaries, timestamps and duration                                            |
| audit_logs                | Policy, approval, execution, settings and administrative activity                                                    |
| evaluation_runs           | Reproducible case results with suite identity, counts and scope                                                      |
| notifications             | Customer-facing workflow outcome, unique workflow, persisted in-app message                                          |
| private checkpoint schema | Standard PostgresSaver migrations, checkpoints, blobs and writes; created by the explicit initializer                |

`refund_requests` and `cancellation_requests` are views, not independent tables. Their `security_invoker` setting preserves the canonical table's RLS. The shared operation table unifies idempotency, approval, and execution semantics.

RLS permits customer reads only through their linked identity and active membership; staff read their member organization. Approval, policy version, event, audit, and evaluation data is staff-only. Browser business writes are revoked. Profile updates have a narrow self-only column grant. Restricted security-definer functions use an empty search path and are executable only by `service_role`, except the three read helpers needed by RLS.

Critical RPCs: `enqueue_run`, `enqueue_action_run`, `prepare_operation`, `decide_approval`, `evaluate_operation`, `execute_operation`, `save_policy`, `transition_run`, `claim_run`, `fail_workflow`, `dashboard_metrics`, and `onboard_workspace`. API code supplies the already verified actor; RPC parameters are never directly forwarded from an untrusted body.

Useful indexes cover membership lookup, customer identity, order/conversation scope, message history, recovery leases, approval/ticket queues, operations, and event timelines. Deployment must apply numbered migrations; schema changes are never made in a UI session.

Storage buckets are private with size and MIME limits. Paths start with organization UUID and, for attachments, customer UUID. Signed access is issued by Express after authorization.
