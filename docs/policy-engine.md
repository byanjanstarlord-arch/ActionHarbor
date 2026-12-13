# Deterministic policies and approvals

The model proposes a tool and arguments. Zod rejects unknown fields, arbitrary tool names, fractional amounts and malformed requests. The pure evaluator in `apps/api/src/policies/engine.ts` supports deterministic tests. `evaluate_operation` and `execute_operation` in PostgreSQL independently enforce the execution boundary under locks.

Demo defaults: 30-day delivered-order refund window, ₹5,000 automatic threshold, higher amounts reviewed, paid delivered orders only, positive amount no greater than order value, and no second refund. Damaged-product review is configurable and off by default. Cancellation is automatic only before fulfillment starts unless all cancellations require approval. Started fulfillment is denied or reviewed according to policy. Unknown actions and missing active policies are denied.

Policy results contain ALLOW, REQUIRE_HUMAN_APPROVAL, or DENY; reason; policy IDs and versions; evaluation timestamp; order evidence references; and low/high risk. Text in a customer message cannot replace a policy result or stored approval.

`prepare_operation` locks the workflow and order, verifies the actual actor and customer, evaluates current policy, stores an immutable logical proposal, and creates a unique workflow approval when required. `draft_refund` never executes a transaction.

`decide_approval` verifies current administrator membership and locks the approval row. The first approved/rejected decision wins. A same-decision retry returns the existing record; a contradictory retry conflicts. Identity, time and reason are persisted and audited.

Execution locks the operation, returns a committed idempotent result when already done, locks the order, and reevaluates current policy. When approval is present or currently required, it verifies approved status, exact proposal equality, decision actor and timestamp, the approver's still-active admin role, and unchanged policy identity/version. An expired or changed condition cannot be overridden by approval. Policy changes can require a new customer request and review rather than silently reusing the old approval.

The simulated transaction, order mutation, operation status, idempotency result, audit record and execution event commit together. Database uniqueness prevents duplicate receipts across different requests for the same order. A partial refund is final for that order in V1; split or cumulative partial refunds are outside this release.

Policy edits validate a complete structured rules object and use optimistic `expectedVersion` checks. The database serializes organization policy updates, retains saved snapshots and audits changes. The LLM has no policy-writing tool. Configure policy rules in the admin screen, never through customer text or uploaded documents.
