# Stateful agent workflow

Each request has a unique organization/request UUID, persisted input, conversation, customer, and authenticated initiating actor. LangGraph's `thread_id` is `organizationId:runId`. A single graph uses the maintained PostgreSQL saver; no production MemorySaver is used.

```mermaid
flowchart TD
  A[Analyze] --> C[Retrieve scoped order evidence]
  C --> P[Plan]
  P --> T[Select validated tool]
  T -->|Lookup or ticket| X[Execute low-risk tool]
  T -->|Sensitive proposal| V[Deterministic policy]
  T -->|Ambiguous or unavailable provider| H[Human support escalation]
  V -->|Deny| R[Reject]
  V -->|Allow| X
  V -->|Review| I[Persist approval then interrupt]
  I -->|Stored approved decision| X
  I -->|Stored rejected decision| R
  X --> F[Persist response and notification]
  H --> F
  R --> F
```

Application states are explicit and guarded both in shared TypeScript and the atomic database transition RPC: RECEIVED → ANALYZING → CONTEXT_RETRIEVAL → PLANNING → TOOL_SELECTED; sensitive actions enter POLICY_CHECK. Review enters PENDING_APPROVAL, then APPROVED or REJECTED. Execution enters EXECUTING then COMPLETED. ESCALATED, FAILED, and CANCELLED are terminal outcomes. The full transition matrix lives in the shared package and the migration.

The model calls only `propose_action`, whose strict schema selects a permitted capability and typed arguments. It cannot call the execution primitive, assert a role, supply approval, or alter policy. A missing order number resolves automatically only when exactly one permitted order exists; otherwise the response asks for a number or escalates a sensitive request. Current lookup context is bounded to 20 orders. The UI offers explicit order-based refund/cancellation forms that do not require an LLM extraction call.

The policy node writes an operation and, when required, an exact persistent approval. The approval node invokes LangGraph `interrupt()`. A later admin endpoint records a database decision; the runtime resumes with a `Command` wake-up value. The node independently rereads the decision. The resume value itself is never authority.

On restart, expired leases become claimable. A new runtime loads graph state and either continues the next node, resumes a decided interrupt, or waits. Completed operation RPCs return their prior result. Customer messages and notifications have stable uniqueness keys. A run is only finalized after its customer outcome is persisted, so a restart between terminal state and notification can finish safely.

Provider requests have per-call timeouts and bounded retry/fallback loops. Invalid or absent model output escalates to a persistent support ticket and performs no sensitive action. Infrastructure or tool failures keep the checkpoint recoverable and set a safe error summary. The durable retry budget eventually marks the run FAILED for investigation. Manual resume does not reset an exhausted retry budget; investigate and submit a new request when appropriate.

Events contain operational summaries, selected tools, policy decisions and evidence references. Neither checkpoints nor audit records are intended to contain private model chain-of-thought; planners do not request or persist it. Checkpoints do contain customer text and scoped order context and therefore remain private operational data subject to retention controls.
