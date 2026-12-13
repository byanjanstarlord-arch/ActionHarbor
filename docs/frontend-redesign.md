# Frontend redesign

## Audit and art direction

The original frontend uses Next.js App Router, Tailwind 4 plus shared CSS, locally bundled Inter, GSAP/ScrollTrigger, Lenis, Recharts and Lucide. Marketing is a single component with a split text/diagram hero, repeated fade-up reveals and mostly even section layouts. Operational screens share a working shell, tables, dialogs, error/loading/empty states and Express data hooks. Their smallest labels are too small for a primary operations interface.

The redesign preserves the existing routes, Auth/session provider, API client, business forms, database and backend. Display typography pairs Instrument Serif with Inter. The visual concept is a manufactured letter A: a protective harbor for an action moving through four controlled stages. Plum establishes the opening and ending; Milk provides editorial reading space; Orange identifies the active decision.

Marketing gets a procedural, lazy-loaded Three.js/R3F/Drei monogram and a coordinated GSAP narrative: hero transformation, typographic mask, pinned workflow, horizontal capability chapters, approval parallax, expanding workspace preview, stacked principles and a returning final monogram. All examples and preview figures are explicitly illustrative. Desktop motion has a natural vertical and reduced-motion alternative.

Operational improvements focus on readable typography, quieter surfaces, clear state colors, refined navigation and restrained panel transitions. Authentication and all operational data flows remain connected to their existing services. Live service verification still requires configured credentials.

## Implementation boundaries

- `components/marketing` composes the product story and explicitly labeled illustrative product behavior. It does not contain real business mutations or fake live statistics.
- `lib/animations/config.ts`, `use-marketing-story`, and `SmoothScrollProvider` coordinate GSAP, ScrollTrigger and a single Lenis ticker. Every context, ticker and listener has cleanup. Lenis is limited to desktop marketing and never wraps the dashboard, forms, tables, or chat.
- `components/three` owns the WebGL renderer, procedural extruded monogram, studio light environment, workflow nodes, demand-driven frame loop, error boundary and static fallback. No external model, HDRI URL, shader service, or unlicensed asset is required.
- `SceneMotion` is an explicit imperative bridge from pointer/scroll input to WebGL. It avoids rerendering React on every animation frame. Device pixel ratio is capped; mobile uses simpler geometry/materials. Inactive viewport scenes unmount and dispose their resources.
- Reduced-motion mode does not mount a Canvas or initialize pinning. The workflow stages, capability chapters and control principles remain available vertically. A footer control lets other visitors pause motion too.
- Marketing mobile navigation uses a native modal dialog for focus containment, Escape and focus return. Operational navigation also has focus trapping, Escape handling and inert off-screen links.
- `workspace-refinement.css` updates all existing operational modules through their shared components and tokens. `WorkspaceEntrance` provides a small route entrance; no WebGL is imported by the operational shell. Existing account, authorization, data hooks, forms and Express operations are preserved.

## Checks

The updated Playwright suite verifies real Chromium WebGL rendering and pointer pixel changes, workflow progression, horizontal gallery movement, reduced-motion content preservation, WebGL unavailability, keyboard menu behavior, public routes and overflow. Axe scans check automatically detectable WCAG A/AA issues; they are not a complete accessibility certification. Live authenticated tests still require development Supabase credentials.

`node scripts/profile-frontend.mjs` profiles a running local production build, captures desktop/mobile/Firefox screenshots, scans the public pages and writes `artifacts/redesign/production-profile.json`. Local load/LCP observations use this machine and software WebGL; they are not Lighthouse scores or field-performance guarantees. Artifacts are ignored by Git.

Dependency checking led to upgrading the existing Vitest development runner to its patched 4.1.12 line. The production dependency audit reported zero known advisories during this redesign. Twelve moderate development-tool lint/matcher advisories remain; forced downgrades or unrelated lint-tool migrations were not applied.
