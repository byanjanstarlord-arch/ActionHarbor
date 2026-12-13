# Deployment preparation

Deploy the Next.js frontend and Express backend as separate Node services. Use a separate Supabase production project. The optional recovery worker is another process of the same backend application, not an independently modeled AI service. The API already runs a recovery loop; an extra worker is useful for operational isolation, with shared PostgreSQL leases.

## Release sequence

1. Configure and test a staging Supabase project. Apply all numbered migrations with a migration runner. Do not load demo seed or demo identities into production.
2. Set the private backend Supabase API key, direct/session PostgreSQL URL, provider credentials/models, verified remote TLS and exact HTTPS `WEB_ORIGIN`. Configure production email verification, reset redirects and Auth SMTP in Supabase.
3. Run the explicit checkpoint initializer once with deployment database credentials: `npm run db:checkpoints`. Keep that schema private and outside PostgREST exposure.
4. Run `npm ci`, checks, deterministic tests, configured database integration tests and the browser suite in staging. Verify actual provider function calling with both configured models and expected failover.
5. Build the web app with production public Supabase URL/key and HTTPS API URL. Those values are build-time public configuration. Run `npm run build` from the root.
6. API: `node apps/api/dist/apps/api/src/server.js`. Web: `npm run start -w @actionharbor/web`. Optional worker: `node apps/api/dist/apps/api/src/worker.js`.
7. Route HTTPS traffic through your hosting gateway. Backend default port is 4000; web default port is 3000. Set gateway timeouts and trusted proxy/rate-limit handling deliberately. Public GET `/api/v1/health` is liveness; API startup verifies database/checkpoint readiness before listening.
8. Provision memberships through trusted administration and exercise customer isolation, high-value approval/rejection, policy change after approval, repeated execution, provider failure and process restart in staging before promoting.

## Container option

The root Dockerfile builds the monorepo and runs the compiled API as a non-root user. Pass `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_URL` as build arguments; private keys are runtime environment only. Override the container command for the web or worker service using the commands above. The image retains development tooling for the explicit initialization command; a smaller hardened image can be introduced after the staging release flow is proven. The Docker image has not been built in this workspace because Docker is unavailable.

This product requires dedicated Express and PostgreSQL TCP connectivity. It is prepared for conventional Node hosting, not packaged into the Sites Cloudflare Worker runtime. No deployment or external account changes were performed during implementation.

## Operational requirements

Use managed secrets, PostgreSQL backups/PITR as appropriate, migration backups, a private connection pool, health monitoring, error/failed-run alerts, and defined retention for messages, audit records and checkpoints. Preserve existing checkpoints across deploys; do not replace a production saver with MemorySaver. Use backward-compatible graph/schema changes for outstanding interrupts.

The recovery worker scans durable unfinished runs and decided approvals. Leases expire after five minutes and are renewed while processing. Do not terminate a deployment with an artificially long frozen old worker; let active leases complete or expire. Idempotent database receipts remain the final duplicate-execution protection. Ten recovery claims exhaust a run into a persisted failure, customer outcome and human-support ticket. Diagnose underlying failures before retrying through a new customer request.

Commercial payment integrations, external email/push notifications, malware scanning, formal incident handling, retention enforcement and production monitoring providers are outside this implementation. See the remaining-work document before declaring production readiness.
