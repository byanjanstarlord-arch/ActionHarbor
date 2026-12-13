# Verification record

## Frontend redesign follow-up

The editorial/3D redesign was verified against a fresh production build on the same date. The backend source, SQL migrations, authentication provider and business API contracts were preserved.

| Check                       | Redesign result                                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production build            | Passed; Next.js prerendered 29 pages/resources, including the new SVG icon, plus dynamic customer/order detail routes                                                           |
| TypeScript and ESLint       | Passed for application, tests, scripts and configuration                                                                                                                        |
| Backend regression suite    | 67 passed, 9 real-database cases explicitly skipped without credentials; Vitest updated to 4.1.12                                                                               |
| Chromium desktop/mobile     | 12 browser tests passed; two live-login cases skipped without credentials, and two platform-specific variants intentionally skipped                                             |
| Real WebGL                  | Canvas rendered; pointer movement changed the rendered pixels; workflow and horizontal gallery progressed with scroll                                                           |
| Motion/fallback             | Reduced motion mounted no Canvas or pinning; all six chapters/four workflow stages remained available; unavailable WebGL retained a usable static scene                         |
| Firefox                     | Homepage, platform, deployment and login checked; no page errors or horizontal overflow                                                                                         |
| Automated accessibility     | No Axe WCAG A/AA findings on `/`, `/features`, `/pricing`, `/login` in desktop Chromium, mobile Chromium, and desktop Firefox; this is not complete accessibility certification |
| Production dependency audit | Zero known advisories reported with `npm audit --omit=dev`; twelve moderate development-only lint/matcher advisories remain                                                     |

The local production profile recorded approximately 567 KB of transferred scripts with the Chromium 3D hero, versus 289 KB in the mobile reduced-motion path. Desktop Chromium recorded three initial long tasks totaling about 1.06 seconds while using software WebGL. These are local observations, not field Web Vitals, network-simulation results, or Lighthouse scores. The reproducible profiling script and ignored `artifacts/redesign/production-profile.json` contain the full observations.

The production frontend was left running at `http://127.0.0.1:3000`. Live authenticated/backend integration checks still require the previously documented Supabase and AI configuration.

## Original implementation verification

Date: 4 November 2026 (Asia/Kolkata). Environment: Windows, Node.js 22.19.0, npm 10.9.3.

Checks actually executed during implementation:

| Check                          | Observed result                                                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Production build               | Shared package and Express compiled; Next.js 16.4.5 Webpack production build succeeded, 28 prerendered pages plus dynamic record routes |
| TypeScript                     | Application workspace checks passed; test/config type checking is also configured                                                       |
| ESLint                         | Passed after selecting the maintained ESLint 10 toolchain with compatible Next.js and React Hooks plugins                               |
| Vitest                         | 67 local tests passed: 37 policy, 16 security/schema/state, 6 provider-contract/fallback, 8 mocked-identity HTTP tests                  |
| Public Playwright              | 6 passed across Chromium desktop and mobile: product/navigation/no overflow, auth routes, configuration/session guard                   |
| Live browser tests             | 2 skipped (desktop/mobile variants); missing development credentials                                                                    |
| Real Supabase/PostgreSQL tests | Written and explicitly gated; not executed against a configured database                                                                |
| Real AI provider calls         | Not executed; unit tests use mocked transport responses                                                                                 |
| Supabase live auth/storage/RLS | Not verified; no credentials or running local Supabase supplied                                                                         |
| Container/deployment           | Prepared, not built or deployed                                                                                                         |

The initial localhost HTTP tests were blocked by environment network permissions; they were rerun with localhost access and all eight passed. The initial Turbopack compile stalled; the supported Webpack compile succeeded. These are environment observations, not claims about a hosted deployment.

The production and local checks are repeated after final source edits; this document should be updated if those final checks change the result. No zero-unauthorized-execution or live model accuracy metric is inferred from these local results.

Official API references consulted for implementation: [Next.js App Router installation](https://nextjs.org/docs/app/getting-started/installation), [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs), [Supabase getUser](https://supabase.com/docs/reference/javascript/auth-getuser), [LangGraph PostgreSQL persistence](https://docs.langchain.com/oss/javascript/langgraph/add-memory), [LangGraph interrupts](https://docs.langchain.com/oss/javascript/langgraph/interrupts), [Gemini generateContent](https://ai.google.dev/api/generate-content), [Gemini function declarations](https://ai.google.dev/api/caching#FunctionDeclaration), [OpenRouter tool calling](https://openrouter.ai/docs/guides/features/tool-calling), [Express async errors](https://expressjs.com/en/guide/error-handling/), and [Tailwind PostCSS](https://tailwindcss.com/docs/installation/using-postcss). Installed package declarations were also inspected for the PostgresSaver schema constructor and setup API.
