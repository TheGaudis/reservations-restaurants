# Réservations: school restaurant bookings

Booking site for the two teaching restaurants of lycée Aristide Briand. React 19 + TanStack Router (Vite SPA, no
server rendering) on GitHub Pages.

**Version 2 is in progress on the `v2` bookmark.** It replaces the Google Apps Script backend (Google Sheets)
with Convex, adds user accounts, and puts both restaurants on one data model. `main` still deploys version 1
and stays untouched until the switch.

## References

- `docs/v2/design.md`: the v2 design and its decisions (schema, roles, access rules, routes, rollout). It wins over
  everything below it in this list. Its § 3 lists provisional choices awaiting Florian (the teacher who runs the
  restaurants): build them so they stay cheap to reverse.
- `docs/v2/plan.md`: the ordered steps, their checkboxes, the checkpoints where Quentin verifies, and a log. To
  continue the work, follow its « How to use this file ».
- Version 1 (code, its spec in `docs/spec/`, its Apps Script `Code.gs`) is on `main`, tagged `v1-react`:
  `jj file show -r v1-react <path>`. Reference for wording and existing UX, no longer binding. No parity requirement
  with version 1.
- `docs/v2/notes-discussion-florian.md`: raw notes behind the design.
- `docs/v2/notes-staff-ux-review.md`: what the UX review of the staff area changed and why, the method, and what
  carries over to a review of the diner side.

## Who works here

Quentin, an experienced developer, drives v2 in English. Later, Florian will maintain the app with Claude, in French,
without being a developer. Build for that: enforce rules on the server, in tests and in lint, so that a mistake fails
a check instead of relying on someone knowing a convention.

## State of the tree

Version 1 code is gone from the tree; it stays readable at the `v1-react` tag, and plan steps name the v1 files
worth reading. Do not bring a v1 behaviour back for its own sake. What v1 left: the toolchain, design tokens
(`src/styles/`), base components (`src/ui/`), the i18n setup (`src/intl/`) and the date helpers of `src/domain/`.
A base component that no v2 screen uses goes away with its tests.

## Commands

- `pnpm install`: dependencies (pnpm 12) and git hooks (`lefthook install`). It also downloads the Node version that
  `devEngines.runtime` in `package.json` declares and `pnpm-lock.yaml` locks; scripts run with it.
- `pnpm dev`: dev server. `pnpm build` then `pnpm serve`: the site as GitHub Pages serves it from `dist/` (port 4311,
  `404.html` for deep links; `vite preview` does not reproduce that).
- `pnpm check:fast` before each commit: i18n extraction, format, lint, `tsc` (app, then `convex/`), `node` and
  backend tests.
- `pnpm check` before a PR: the same plus every Vitest project and knip.
- `pnpm test:node`, `pnpm test:backend` (Convex functions on `convex-test`), `pnpm test:browser`, `pnpm test`,
  `pnpm test:e2e`, `pnpm storybook`.
- `pnpm i18n:extract` after adding or changing a message: it also compiles `translations/gsw.json`, the Alsatian
  catalogue, to `translations/gsw.compiled.json` (`pnpm i18n:compile` alone).
- `pnpm dev:backend`: `convex dev` against a local backend, no account needed. It pushes `convex/`, regenerates
  `convex/_generated/` and writes `VITE_CONVEX_URL` to `.env.local`. In a session, run it once with
  `CONVEX_AGENT_MODE=anonymous pnpm dev:backend --once` after changing the schema or a function signature.
- Variables of the backend are declared in `convex/convex.config.ts` and set with `pnpm exec convex env set`.
  Sign-in needs `ALLOWED_EMAIL_DOMAINS` (comma-separated) and `SITE_URL` (where the emailed links land; in
  development `http://localhost:5173/reservations-restaurants`): unset, each refuses every sign-up. Without `RESEND_API_KEY`, emails are kept in the
  `devOutbox` table: `pnpm exec convex data devOutbox` shows the link of a sign-up.
- Telemetry is PostHog (EU cloud), silent without a key. The site reads `VITE_POSTHOG_KEY` at build time: a
  repository variable in CI, `.env.development.local` for `pnpm dev` (never `.env.local`: a local build must stay
  silent, the E2E tests refuse any outside request), `.env.cloudflare.local` for the development site. The backend
  reads `POSTHOG_PROJECT_TOKEN` and `POSTHOG_HOST` (`https://eu.i.posthog.com`), and `POSTHOG_PERSONAL_API_KEY` to
  read feature flags.
- `pnpm exec convex run seed:demo` fills an empty development backend: the two restaurants and sample services.
  `seed:restaurants` creates the restaurants alone. `pnpm exec convex run seed:term '{"follower":"<address>"}'` adds a
  term of days around today, past ones included, some followed by that staff account (local backend or development
  site only).
- `pnpm deploy:cloudflare`: the development site of v2 on Cloudflare Workers (`wrangler.jsonc`, served at `/`). It
  pushes `convex/` to the cloud development deployment whose deploy key is in `.env.cloudflare.local`
  (`CONVEX_DEPLOY_KEY=dev:…`, refused unless it starts with `dev:`), builds against it and uploads `dist/`. It needs
  `pnpm exec wrangler login` once. That deployment has its own variables, set with
  `pnpm exec convex env set --env-file .env.cloudflare.local`: `SITE_URL` is the address of the Worker; while it is
  unset, every sign-up and password reset is refused.
- `pnpm test:e2e` needs `pnpm build` first; Playwright starts the local backend (a new one when `.convex/` is
  empty), `e2e/global-setup.ts` waits for its functions, seeds the demo data and sets the variables the tests need,
  then `dist/` is served.
- `pnpm ux:walk`, after `pnpm build` and with the local backend running: every screen as a visitor, a user and
  staff, at 390 × 844 and 1280 × 900, screenshots and the actions of each in the git-ignored `ux-walk/` (`index.md`),
  and the tap areas under 44 px on a phone (`tap-areas.md`).

## Hard rules

- Never push to `main`; never move the `v2` bookmark backwards. The repo uses jj: `jj commit`, not `git commit`.
- Never touch a production Convex deployment or real data from a session: no deploy, no dashboard edit, no import
  run. Tests and dev use a local or dev deployment.
- Never modify `.claude/`.
- Every Convex function checks the caller's role on the server. It is declared with a builder of
  `convex/functions.ts` (`publicQuery`, `userQuery`, `staffMutation`, `adminMutation`…), which runs the check of
  `convex/access.ts` before the handler; lint forbids the raw `query` and `mutation`. A hidden button is not a
  protection. Access table: design § 7.
- An AI agent connected by a person (MCP, design § 11) gets no rule of its own. A tool of `convex/mcp*Tools.ts` is
  declared with `agentTool`, names its scope, and calls the agent twin of the function the screen uses
  (`userMutationTwins`, `staffQueryTwins`… of `convex/functions.ts`: one handler, two functions), which reads the
  role of the account again on every call. No tool argument says whose bookings are touched. A new tool gets its
  sample arguments in `convex/mcp.test.ts`, whose tables then check its scope and its role.
- A public query returns objects built field by field, and declares a `returns` validator so that Convex refuses any
  other field: never a `bookings` document, never a staff-only field.
- Capacity and stock: seats and portions taken are never stored. They are the sum of the active bookings
  (`convex/seats.ts`), and the mutation that writes a booking reads that sum in the same transaction before it
  writes. No count is computed on the client.
- Cancelling sets a status. Bookings and services are not deleted. The one exception: a draft service that no
  booking row ever pointed at is deleted when discarded (`services.discardDraft`), with its items.
- Nothing that names a person goes to PostHog: no name, address, class or observation, in an event, a property or a
  recording. PostHog is reached only through `src/telemetry.ts` and `convex/telemetry.ts`; an account is its id and
  its role. A feature flag (`useFlag`, `posthog().isFeatureEnabled`) shows or hides, it never replaces a check of
  the server.
- A mutation that records an event takes `session: telemetrySession` and hands it to `track`; the screen sends
  `telemetrySession()` of `src/telemetry.ts`. A browser that refused to be measured sends `null`, and the backend
  then records nothing. An event of the backend holds figures and codes only.
- Money is integer cents. Prices are copied restaurant → service → booking, never read live from the parent.
- Reference time is Europe/Paris (`domain/paris.ts`); business days are ISO strings; never `new Date()` or
  `Date.now()` during render.
- No package added without Quentin's agreement; exact versions (`save-exact`).

## Where state lives

- URL (valibot search params with `v.fallback`): filters, selected day, view.
- Convex, read through its TanStack Query adapter: everything the server knows, including the signed-in user.
  Query options come from `liveQuery` (`src/live-query.ts`): the route loader preloads them with
  `ensureQueryData`, the component reads them with `useSuspenseQuery`.
- TanStack Form: form input (no `useState` for a form value).
- `useState`: ephemeral UI only. Everything else is derived with `domain/`.

## React

Lint enforces the first two. The rest is checked in review: when in doubt, write less React.

- An effect only synchronises an external system, and lives in a `use-*.ts` hook or in `src/ui/`, never in a screen.
  Otherwise: derive during render, act in the event handler, reset state with `key`.
- No `useMemo`, `useCallback`, `memo` (React Compiler); no `forwardRef`.
- No state copied from props or query data. No `useState` flag for loading or error: pending and error come from the
  query, the mutation or the form.
- Loading and errors belong to the route: the loader preloads, the component reads with a suspense query, the route's
  pending and error components render the rest. No `isLoading` ladder in a component.
- No component defined inside another, no `renderX()` helper: extract a component. Keys are ids, never indexes.
- A custom hook wraps an external system or is used twice. No `usePageLogic` hook holding a screen's whole body.
- No `as` cast and no defensive `?.` or `??` on a value typed as present. Narrow, or fix the type at its source.
- Variants as `data-*` or composition (`children`), not a growing list of boolean props.
- Navigation through `<Link>`. Imperative `navigate` only in an event handler or a mutation's `onSuccess`.
- Staff and admin features are routes under `/staff`, not panels toggled on a public page (design § 9).

## Text and formats (react-intl: French, and Alsatian)

- Displayed text is written in French, the source language. No hard-coded text in JSX or attributes: `<FormattedMessage id defaultMessage description />`
  in JSX, otherwise a local `const x = defineMessage({ … })` passed to `intl.formatMessage(x)`. A message shared by
  several files is exported alone from `intl/common-messages.ts` or next to its feature.
  `defineMessages` is not used. A descriptor stored without `defineMessage` is not precompiled and shows raw ICU in
  production.
- `pnpm build` fails if a message of `translations/fr.json` is not precompiled in `dist/` (`scripts/post-build.ts`).
  React Compiler can move the props of a `<FormattedMessage>` out of reach of the precompiler, and tests do not see
  it: a message that takes `values`, or sits in a component with an early return, is safer as a module-level
  `defineMessage` passed to `intl.formatMessage`.
- Explicit English ids by area (`booking.form.name.label`, `staff.service.open`, `common.action.cancel`).
- Plurals and ordinals in ICU; amounts with the `euro` format; dates through `intl/dates.ts`; no hard-coded space
  around an amount.
- French typography in messages: « », non-breaking spaces written ` ` in a JavaScript string (never in a quoted
  JSX attribute); an apostrophe followed by `{` or `}` is doubled (`''`).
- The site also shows in Alsatian (`gsw`), a bonus and not a priority: a message that `translations/gsw.json` lacks
  shows in French, and that is fine. A new French message needs no Alsatian text. A message whose arguments change,
  or that is removed, is fixed or removed in `translations/gsw.json` too (same arguments and select keys, `’` never
  `'`), then `pnpm i18n:extract`: the `node` test `src/intl/catalogue.test.ts` says which. Names of days and months
  come from `intl/dates.ts`, never from `Intl`.

## Code conventions

- English everywhere except displayed text: identifiers, files, comments, message ids, commits, PRs, developer docs.
  URL segments are English too (`/staff`, `/me`).
- Backend in `convex/`: schema, functions, access helper, and their tests. Domain types come from the Convex schema;
  do not hand-write a parallel model.
- The schema holds only what built features use. A table, field, index or union variant for a later phase is added
  by the change that first reads or writes it, even when `docs/v2/design.md` already describes it.
- Named exports; no barrels; `@/` alias; co-location `X.tsx`, `X.module.css`, `X.test.tsx`, `X.stories.tsx`.
- `domain/` without React; `ui/` without business logic; Base UI imported only in `ui/`.
- Browser target: Baseline Newly available. A CSS feature or web API outside it needs a fallback; Safari on iPhone
  is the browser to check first.
- Styles: CSS Modules and `var(--…)` tokens; variants as `data-*`; no hard-coded colour, size or radius (print margin
  boxes excepted).

## Tests

- Written with the code.
- Backend: Vitest with `convex-test`. Each access rule of design § 7, the capacity and stock limits under concurrent
  bookings, and the cutoff get a test.
- Pure logic: `it.each` tables (`node` project). Components and routes: Vitest Browser Mode against mocked query data.
  Stories: one story is one rendered state.
- E2E: a few Playwright flows against a local Convex backend. Network isolation as in `e2e/fixtures.ts`.
- Reference date for tests: `TEST_NOW` in `src/test/clock.ts` (Monday 5 October 2026, 9:30 in Paris).
- No `test.skip`, no local `retries` to hide a flaky test.
- A test in `src/routes/` is prefixed with `-` (`-routes.test.tsx`), or the route generator reads it as a route.
- In cloud sessions Chromium is preinstalled (`PLAYWRIGHT_CHROMIUM_EXECUTABLE`); never run `playwright install`.

## Lint and types

- `pnpm check` must pass. Fix the code.
- `tsconfig.json` extends `@tsconfig/strictest`.
- No inline `oxlint-disable`, no loosened `tsconfig` option. A proven false positive gets a commented override by file
  pattern in `.oxlintrc.json`.

## Working

- Short changes on top of `v2`. Once Quentin has approved a checkpoint, move the `v2` bookmark to the last commit he
  reviewed, never past unreviewed work. Quentin merges.
- Generated files are committed: `src/routeTree.gen.ts` (regenerated by `pnpm build` or `pnpm dev`),
  `translations/fr.json` and `translations/gsw.compiled.json` (`pnpm i18n:extract`), and Convex's `_generated/` once
  it exists.
- A decision that changes `docs/v2/design.md` is written there in the same change.
- Ask Quentin design decisions through the question dialog, one batch at a time.

## Writing

- Write plainly, without filler: comments, commit messages, PR descriptions, docs.
- Comment only what the code cannot say: a constraint, a trap, a surprising choice. No references to doc sections, no
  restating the code, no history.
- Commits and PRs in English: subject « Area: action », for example « Backend: booking mutation with capacity check ».
  Body, when the subject is not enough: what changed and why.
