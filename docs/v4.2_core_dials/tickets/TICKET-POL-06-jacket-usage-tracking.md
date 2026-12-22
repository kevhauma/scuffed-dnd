# TICKET-POL-06 — Usage tracking with jacket

- **Area:** Integration and polish
- **Type:** Feature
- **Traceability:** No numbered requirement covers usage tracking (see Notes). Touches v3 Req 47.2,
  47.3 (every variable documented) and 47.7 (no variable names *this* backend); jacket's DESIGN.md
  § Integration, jacket ticket INT-4

## User story

As the owner, I want Scuffed DnD to report page views and API calls to my self-hosted tracker
(jacket), so I can see which parts of the game get used without a third-party analytics service.

## Description

One script tag for page views and jacket's fetch-handler middleware around the API for API calls.
Both switch on with `JACKET_URL`, so dev and a fresh checkout send nothing. Not part of the Core
Dials milestone's subject; it sits here only because this is the open milestone.

## Current situation (as-is)

- [`__root.tsx`](../../../src/client/routes/__root.tsx) renders `<head>` for every page through
  `HeadContent`; no tracking. It is rendered on the server **and** hydrated in the browser, and the
  client root may not import `src/server/env.ts`, so it cannot read a server variable directly.
- [`entry.ts`](../../../src/server/entry.ts) hands `/api/*` to
  [`apiRouter.ts`](../../../src/server/http/apiRouter.ts)'s `handleApiRequest`, which answers `null`
  for anything else, and that falls through to the SSR render.

## Desired result (to-be)

- [`http/jacket.ts`](../../../src/server/http/jacket.ts): a copy of jacket's README snippet
  (*TanStack Start, or any fetch handler*), reading its two settings through `env.ts`'s
  `jacketEnv()`. `apiRouter.ts` wraps the API handler with it, so only `/api/*` calls are recorded —
  not page renders or static files — under the route table's template (`reportedRoute`), never the
  raw path: `/api/invites/:code`, the auth subtree as `/api/auth/*`, an unanswered path as
  `/api/(unknown)`.
- `entry.ts` passes `jacketUrl` to the render as request context; the root route's loader reads it
  with `getGlobalStartContext()` and its `head()` adds `<script defer src="$JACKET_URL/s.js">` when
  it is set.
- `JACKET_URL`, `JACKET_TOKEN` in `ENV_VARIABLES`, `.env.example` and the README's variable table;
  set in the production `.env` together with a `scuffed-dnd` entry (origin + token) in jacket's
  `sites.json`.

## Acceptance criteria

- [ ] A page view and an API call land in jacket **in production**. (Locally, 2026-12-22: jacket on
      :18321, `vite dev` with `JACKET_URL` set — headless Edge loading `/sessions` and `/play` added
      `page` rows for `scuffed-dnd`, and the `/api` calls below added `api` rows. Production waits
      for the deploy.)
- [x] Paths with ids group under their template. (`GET /api/rulesets/<uuid>` twice → two rows
      `/api/rulesets/:id` 401 against a local jacket; `reportedRoute` tests in `apiRouter.test.ts`:
      invite codes, auth tokens and unknown paths never leave as text; `/api/health` stored nothing)
- [x] `JACKET_URL` unset sends nothing: no script tag, no middleware work, no timer. (`/play` has no
      `s.js` with it unset and `<script src="…/s.js" defer="">` with it set; `withJacket` returns the
      handler unchanged and starts no timer, covered by jacket's `examples/fetch.test.ts`)
- [x] Stopping jacket does not slow or break the app. (jacket stopped, 20 `/api` calls and a flush
      later: `/api/rulesets` 401 in 5 ms, `/api/nothing` 404 in 3 ms)
- [x] The boundary tests still pass — no second listener, no `src/server` import from the client,
      `env.ts` still the only reader of the environment. (`yarn run check` clean;
      `architecture/boundaries.test.ts`, `serve.test.ts`, `env.test.ts` green)
- [x] Verified via the fallow skill and the coding-conventions skill. (`fallow audit --base main`:
      no issues in the changed files, complexity 0, duplication 0; `npx vitest run` 4794/4794,
      `npx tsc --noEmit` at its baseline of 2, `yarn run check` clean. The one convention knowingly
      not followed is nested calls inside the copied snippet — see Notes)

## Notes

- **The snippet is copied, not depended on** — jacket's README is its source and its tests live
  there. It keeps jacket's style (nested calls included) so the two copies compare line by line.
- **Templates, not raw paths:** jacket only turns numeric, UUID and long-hex segments into `:id`.
  Better Auth account ids and invite codes are neither, and invite codes and Better Auth reset tokens
  are bearer secrets, so the raw path is never sent; the route tables already hold the templates.
- TanStack's `<Script>` removes head scripts from the DOM once hydrated; the tag has already run
  and `s.js` keeps reporting SPA navigation through its `pushState` hook.
- No numbered requirement covers usage tracking; it is the owner's operational tooling rather than a
  User- or Player-facing behaviour, so none is proposed.
