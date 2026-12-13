# Architecture

```mermaid
flowchart LR
  W[Next.js browser UI] --> A[Supabase Auth]
  W -->|Bearer JWT + selected organization| E[Express REST API]
  E --> V[Auth verification and membership checks]
  V --> R[Scoped repositories]
  E --> G[Single LangGraph workflow]
  G --> P[Gemini or OpenRouter planner]
  G --> T[Validated tool registry]
  T --> D[Deterministic PostgreSQL policy and atomic operations]
  D --> H[Persisted approval queue]
  H -->|Authorized administrator decision| E
  G --> C[Private PostgreSQL LangGraph checkpoints]
  R --> S[Supabase PostgreSQL]
  E --> B[Private Supabase Storage signed URLs]
```

Next.js owns presentation, routing, session UX, and temporary UI state. It never owns a payment, policy, authorization, tool, or workflow decision. Browser Supabase access is used for authentication; business records go through Express. The protected UI is a client-side session gate; no private business records are embedded in prerendered pages. The backend remains the security boundary.

Express verifies each token with Supabase `auth.getUser`, resolves active organization membership from trusted rows, derives the linked customer, validates requests, and passes an immutable actor to scoped services. Platform owners still need membership in the selected organization; there is no implicit cross-tenant bypass.

`Operations` commits requests through an atomic enqueue RPC before dispatch. `agent_runs` doubles as the durable queue, so there is no Redis or separate queue service. The API's recovery loop and optional standalone worker claim expiring PostgreSQL leases. A worker reconstructs the current actor membership, loads the same graph thread, and resumes checkpointed tasks. Ten claims bound recovery retries; human waiting periods do not consume retries in the recovery loop.

LangGraph is the stateful orchestrator. The model only produces a strict `Proposal` via native function calling. It receives the customer request and bounded recent order references, not credentials or database handles. Tools retrieve order evidence and propose operations. PostgreSQL independently checks policy and approval when executing. Responses are assembled from factual tool results.

The pure TypeScript policy evaluator supports preview and deterministic evaluations. PostgreSQL repeats the essential checks under locks as the execution authority. Database integration tests exercise that boundary separately; a passing TypeScript suite does not prove database enforcement.

Supabase stores all important records. Workflow snapshots use the maintained LangGraph PostgreSQL saver in a private schema; application state and operational events remain in public-schema tables protected by RLS. Checkpoints are not duplicated in a custom table.

Design tokens implement the requested Plum/Milk/Orange palette, with locally bundled Instrument Serif for editorial display and Inter for interface text. Marketing uses a procedural Three.js/React Three Fiber/Drei monogram and GSAP/ScrollTrigger coordinated with Lenis. Heavy scenes are dynamically imported, rendered on demand, and unmounted out of view. Reduced-motion and unavailable-WebGL paths preserve a static branded scene and linear content. Operational screens keep native scrolling. Recharts renders actual SQL aggregates. Operational tables use bounded pagination; page-local search is labeled accordingly. See the frontend redesign document for the visual and animation architecture.
