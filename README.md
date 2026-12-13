# ActionHarbor

**Every customer request. Resolved with control.**

ActionHarbor is an agentic customer-operations application for commerce teams. A single LangGraph workflow interprets requests, retrieves scoped records, proposes operations, and pauses for human review when deterministic policy requires it. Express and PostgreSQL authorize and execute operations independently of the model.

> **Simulation Notice:** All refund and cancellation transactions are **simulated**. No payment gateway is connected.

![ActionHarbor landing hero showing editorial typography and procedural 3D brand mark](docs/images/hero-landing.jpg)

---

## Interface & Control Preview

ActionHarbor pairs an editorial marketing surface (Instrument Serif / Inter typography, procedural interactive 3D brand mark, scroll-driven chapters, and WebGL/motion-reduction fallbacks) with a policy-governed customer operations workflow.

|                                                               Deterministic Policy & Recovery                                                               |                                                                  Human-in-the-Loop Approval                                                                   |
| :---------------------------------------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------------: |
| ![Capabilities overview: deterministic policy engine, human approval queue, and persistent workflow recovery](docs/images/capabilities-policy-approval.jpg) | ![Human approval chapter: Automation knows when to ask, pausing a ₹25,000 refund proposal for administrator judgment](docs/images/human-approval-control.jpg) |
|            _Capabilities `03`–`05`: deterministic allow/approval/deny rules, queued human judgment, and checkpointed recovery across restarts._             |                    _High-value proposals pause execution until an authorized administrator reviews the evidence and backend re-verifies._                     |

---

## Implemented

- **Web Application & Design System**: Next.js App Router marketing site, Supabase authentication screens, customer support portal, and admin workspace. Features Instrument Serif/Inter typography, a procedural interactive 3D brand mark, scroll-driven marketing chapters, and motion-reduction/WebGL fallbacks.
- **Commerce Operations**: Orders, customer history, conversations, tickets, refund/cancellation requests, and administrator approval review.
- **Policy, Audit & Analytics**: Versioned structured policies, database-backed activity analytics, execution events, checkpoints, tool registry, and persisted deterministic evaluation results.
- **Bounded AI Planning**: Gemini and OpenRouter native function-call planners with strict Zod validation, bounded retries, and optional fallback. Customer replies use actual backend results rather than free-form generated claims.
- **Durable Execution**: PostgreSQL-backed LangGraph checkpoints, durable work queue, worker leases, recoverable human interrupts, atomic mock operations, and persistent idempotency.
- **Security & Multi-Tenancy**: Organization membership checks, customer ownership enforcement, RLS, restricted RPCs, private storage, signed file access, HTTP hardening, and redacted logging.

---

## Stack & Structure

**Stack:** Node.js 22.19+, npm workspaces, TypeScript, Next.js / React / Tailwind CSS, GSAP / ScrollTrigger / Lenis, Lucide, Recharts, Express 5, Zod, Supabase, LangGraph.js, PostgreSQL checkpointer, Vitest, and Playwright. Exact installed versions are locked in `package-lock.json`.

```text
apps/web         Next.js UI; business operations always call Express
apps/api         Auth verification, scoped repositories, tools, policies, workflows
packages/shared  Shared schemas, states, permissions, currency display
supabase         Ordered migrations, private buckets, development commerce seed
scripts          Explicit development identity provisioning
e2e              Browser smoke tests and credential-gated live tests
docs             Architecture, contracts, setup, deployment, verification limits
```

---

## Quick Start

1. **Install dependencies** (requires Node.js 22.19+):
   ```bash
   npm ci
   ```
2. **Prepare Supabase & PostgreSQL**: Configure a dedicated development Supabase project, or install the Supabase CLI and Docker and run `supabase start`. Neither is bundled as an alternate database.
3. **Apply schema & development seed**: Apply the migrations in `supabase/` in order and, for development only, `supabase/seed.sql`. See the [setup guide](docs/setup.md) for local and hosted paths.
4. **Configure backend environment**: Copy `.env.example` to `.env` at the repository root and set the server Supabase credentials, PostgreSQL connection string, and an AI provider key (`GEMINI_API_KEY` or `OPENROUTER_API_KEY`).
5. **Configure frontend environment**: Create `apps/web/.env.local` with **only** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_URL`.
6. **Initialize checkpoints** (run once):
   ```bash
   npm run db:checkpoints
   ```
7. **Provision demo identities** _(optional)_: Set development demo passwords in `.env` and run `npm run demo:provision` to link real Supabase accounts to seeded commerce records.
8. **Start the application**:
   ```bash
   npm run dev
   ```
   - Web UI: [http://localhost:3000](http://localhost:3000)
   - API Health: [http://localhost:4000/api/v1/health](http://localhost:4000/api/v1/health)

> **Access & Credential Notes**
>
> - An ordinary signup can create its own empty workspace and does not automatically gain access to seeded or existing organizations. Administrators can link existing verified accounts under **Settings → Team**. Platform-owner roles require trusted database administration; public signup cannot grant them.
> - The public marketing site can run standalone with `npm run dev:web` without credentials. Operational views show a configuration error until their services are connected; there is no fake live dashboard.

---

## Commands

| Command                               | Purpose                                                             |
| ------------------------------------- | ------------------------------------------------------------------- |
| `npm run dev`                         | Build shared contracts, start Express and Next.js                   |
| `npm run dev:web` / `npm run dev:api` | Start an individual application                                     |
| `npm run build`                       | Build shared package, API, and production web app                   |
| `npm run typecheck`                   | Strict TypeScript checks                                            |
| `npm run lint`                        | ESLint with Next.js and React Hooks rules                           |
| `npm run format`                      | Prettier formatting                                                 |
| `npm test`                            | Deterministic unit/HTTP tests; database suite skipped by default    |
| `npm run test:integration`            | Real Supabase/PostgreSQL suite when `RUN_DATABASE_TESTS=1`          |
| `npm run test:e2e`                    | Chromium desktop/mobile tests; live login tests require credentials |
| `npm run db:checkpoints`              | Initialize the private PostgreSQL checkpointer schema               |
| `npm run worker`                      | Run an additional durable recovery worker                           |

Install the Playwright browser once with `npx playwright install chromium`. Next.js uses its supported Webpack compiler; the initial Turbopack build stalled in this Windows execution environment.

---

## Verification & Completion Boundary

Local build, lint, TypeScript, deterministic tests, and public desktop/mobile browser checks have been run. See [verification](docs/verification.md) for precise results and scope. Supabase migrations, live authentication, database races/recovery, and live AI provider calls **have not been verified** in this workspace because no service credentials or running PostgreSQL instance were supplied.

This is a buildable, substantial V1 implementation, **not a fully accepted production release**. See [remaining work](docs/remaining-work.md) for production gates and narrower product gaps. In particular, there is no demonstrated 0% unauthorized-execution rate or live tool-selection accuracy claim.

---

## Documentation

[Setup](docs/setup.md) · [Architecture](docs/architecture.md) · [Database](docs/database-schema.md) · [Agent workflow](docs/agent-workflow.md) · [Policy engine](docs/policy-engine.md) · [REST API](docs/api-documentation.md) · [Security](docs/security.md) · [Deployment](docs/deployment.md) · [Frontend redesign](docs/frontend-redesign.md) · [Verification](docs/verification.md) · [Remaining work](docs/remaining-work.md)
