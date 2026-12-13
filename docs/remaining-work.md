# Completion boundary and remaining work

The repository contains the principal end-to-end implementation paths and a production web/API build, but **ActionHarbor V1 has not met every acceptance criterion in the master brief**. Keep these limits visible when evaluating the code.

## Must verify with configured services

- Apply and execute all SQL migrations against the intended Supabase PostgreSQL version; verify RPC grants, private buckets and RLS with actual customer/staff tokens.
- Initialize the private PostgresSaver schema and run the real integration suite. It covers operation concurrency, approval restrictions, cross-organization access, RLS, cancellation, durable interrupts and provider-failure escalation with deterministic planners. Add further cases for changed policy/proposal, revoked membership, distinct concurrent requests and abrupt process termination under load.
- Test live signup/login/logout, confirmation, reset and persistence with the target project's Auth settings.
- Test Gemini and OpenRouter function-call payload compatibility with the selected account models. No live provider call has been made.
- Exercise the complete UI approval and customer flows with seeded real Supabase identities. The default public browser suite does not cover authenticated database-backed operations; the credential-gated browser case currently covers login and module navigation.
- Build/run the container, configure staging hosts, test verified TLS and reverse-proxy behavior, and perform the stated deployment release sequence. No deployment exists yet.

## Product scope still narrower than the full brief

- Platform-owner UI does not yet provide cross-organization creation/administration; owners use membership-scoped workspace access. Public onboarding creates a single workspace for an unassigned user.
- Team settings can add/update existing verified members; invitation delivery, member suspension/removal controls, custom approval grants and a last-administrator management flow are not implemented.
- Tickets can update status/resolution; the assignment field is supported by the API but the current UI preserves the existing assignee rather than providing an assignment picker. Conversation assignment controls are not implemented.
- Notifications persist in-app and appear as conversation outcomes. There is no dedicated notification inbox, read-state interface, email or push delivery.
- Storage signing is implemented, but upload/download controls, exported reports, policy-document ingestion and supporting attachment review are not yet exposed in the UI.
- Customer/order data is seeded mock commerce. Product/order administration and external commerce integrations are not implemented; customer creation is available to admins.
- Registry exposes schemas and risk; recorded tool usage is in Analytics, rather than per-tool cards. Graph explorer shows current/pending nodes and the event history, not a full interactive graph editor. Agent provider configuration is server-environment based and has a read-only explanatory UI.
- Rates for task completion, escalation, approval and latency use database records. Tool-selection accuracy, escalation precision and unauthorized-action rate remain explicitly unmeasured. There is no labeled live-model benchmark or automatically calculated acceptance-level unauthorized-execution metric. Provider usage/cost is recorded when supplied, but aggregate cost per resolved case and provider failure rate need reporting work.
- Current search filters a paged table locally; inbox/message history is bounded to 100 conversations and 500 messages. Larger histories need cursor pagination and server-side search. Attachment evidence, report export and policy exceptions need further UX.
- Current API routing is centralized in one module with business logic delegated to services/repositories/RPCs. Split route modules by resource as the API grows; there are no redundant empty controller layers.
- Dedicated accessibility auditing of authenticated states and broad device/browser coverage remain. Public Chromium desktop/mobile no-overflow and navigation checks have passed.

## Production hardening to complete

Establish retention and deletion policies for personal data/checkpoints, upload scanning, operational monitoring/alerting, backup/restore drills, distributed gateway rate limits for scaled instances, response headers/CSP for the deployed web host, and load/fault-injection testing of worker leases/checkpoint races. Review service-role usage and restrict production database credentials according to your hosting architecture.

Do not describe unrun integrations as tested, or the deterministic policy suite as proof of a 0% unauthorized-action rate. The next coherent milestone is a configured staging Supabase deployment with real integration tests and full customer-to-admin browser scenarios passing.
