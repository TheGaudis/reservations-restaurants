# Version 2: plan and tracking

What to build is in `design.md`. This file says in what order, and tracks where we are.

## How to use this file

Starting a session with no context:

1. Read `CLAUDE.md`, `design.md`, then this file.
2. Find the first unchecked step. Check the log at the bottom for anything left half-done.
3. Do the steps in order. One step is one commit on top of `v2`; tick its box in the same commit.
4. At a **Checkpoint**, stop. Tell Quentin what to try and how, and wait for his go-ahead before the next phase.
   Once he approves, move the `v2` bookmark to the last commit he reviewed.
5. A step that turns out wrong or too big: fix the plan in the same commit and say so. A decision that changes the
   design goes into `design.md` too.
6. Add a line to the log when something would surprise the next session: a deviation, a blocker, a version pinned
   for a reason.
7. A phase that adds screens starts with a UX pass (below).
8. The schema grows with the phases. The step that first uses a table, a field or an index adds it; nothing is
   declared for a later phase.

### UX pass

Short, before the first screen of a phase is built:

1. List the tasks the phase adds: who, how often, on which device, what they must see to decide.
2. Walk the app as it is with those tasks in mind, on a phone first (`scripts/ux-walk.ts` once phase 4b has
   added it), and note where the new screens attach.
3. Look up only the questions that stay open; say which ones no source settles.
4. Put the choices to Quentin in one batch, write his picks into `design.md`, adjust the steps of the phase.

`pnpm check:fast` passes before every commit, `pnpm check` before every checkpoint.

## Needed from Quentin

None of these blocks phases 0 and 1. Each names the phase that needs it.

- [ ] Convex project created in the EU region, dev deployment access for sessions (phase 3 at the latest; before that,
      sessions use a local backend)
- [ ] Resend account and sender domain (phase 3, for real emails; tests never send)
- [ ] Florian's answers on design § 3, at least points 1, 2, 7 before phase 4 and points 3 to 6 before phase 6;
      points 10 to 12 (by day or by restaurant, tier on the profile, meal time) at checkpoint 4b
- [x] Baseline target for CSS and web APIs: Baseline Newly available (Quentin, 24 November 2026)
- [ ] Print layouts wanted for each restaurant (phase 5)
- [ ] Reminder timing: day before or morning (phase 8)
- [ ] Retention of personal data (phase 10)
- [ ] An export of the Sheets data to develop the import against (phase 9)

Packages this plan adds, to approve once: `convex`, `@convex-dev/auth`, `@convex-dev/resend` and its peer
`convex-helpers`, `@convex-dev/react-query`, `convex-test` and `@edge-runtime/vm`, a web push library for Convex
actions, `vite-plugin-pwa`. Exact versions chosen when each is added and noted in the log.

## Reading version 1

`v2` does not keep v1 code or docs on the side. Everything stays on `main` (tagged `v1-react` in phase 0):

```
jj file show -r v1-react src/domain/gauge.ts
jj file list -r v1-react src/features
```

Read v1 only where a step says so, for wording, layout or a rule worth keeping. Do not port its data flow (etag,
local copy, staff password, search-param panels).

## Phase 0: clean the repo

Goal: a small tree before any backend work. All of it remains on `main`.

- [x] Tag `main` as `v1-react` (local; Quentin pushes it)
- [x] Remove `docs/migration/`; drop `--disable-nested-config` from the lint and format scripts and from `CLAUDE.md`
      if nothing else needs it; fix knip, lint and CI references to the folder
- [x] Remove `docs/spec/`
- [x] Remove `Code.gs`; replace the README with a short v2 stub (what the project is, `v2` in progress, link to
      `docs/v2/`, the commands)
- [x] Update `CLAUDE.md`: references, « State of the tree », and any rule that cites a removed file; strip
      section-reference comments (`04 § 5.3`, `PLAN § 6`) from the files that survive phase 2 (`src/ui/`,
      `src/styles/`, `src/intl/`, `src/domain/paris.ts`, config files)

**Checkpoint 0.** Quentin looks at the tree and the diff stat. `pnpm check` still passes on the v1 app.

## Phase 1: backend foundation

Goal: the schema and the rules of design § 2 and § 7 exist and are tested, with no UI.

- [x] Add Convex; local backend for dev and tests; `convex/` folder; scripts and their documentation in `CLAUDE.md`;
      lint, `tsc` and knip cover `convex/`
- [x] Schema of design § 2, limited to what phases 1 to 4 use
- [x] Vitest project for `convex-test`, wired into `pnpm check:fast` and CI
- [x] Access helper (`requireUser`, `requireStaff`, `requireAdmin`), function builders that apply it, and their tests
- [x] Seed: the two restaurants with their default prices
- [x] Public queries: restaurants, upcoming services, one service with its counters; a test proves no booking
      field leaks

**Checkpoint 1.** Quentin reviews the schema as code and the test list.

## Phase 2: new app shell

Goal: the v1 app is gone, an empty v2 app talks to Convex.

- [x] Delete v1 (no `legacy/` copy): `src/api/`, `src/mocks/`, `src/queries/`, `src/mutations/`, `src/session/`,
      `src/background/` (keep the clock if still useful), v1 routes and features, `src/domain/` except what v2 reuses
      (`paris.ts`, date helpers), early-fetch in `index.html` and `vite.config.ts`, `e2e/regression/`,
      `e2e/smoke-production.spec.ts`, msw, zustand if nothing uses it, their env files and scripts. Keep toolchain,
      `src/styles/`, `src/ui/`, `src/intl/` setup.
- [x] Convex client and TanStack Query adapter in `main.tsx`
- [x] Route skeleton of design § 9 with placeholder pages; `/staff` guarded by role. The home route is the reference
      for the loading and error convention of `CLAUDE.md` « React »: loader, suspense query, pending and error
      components
- [x] Home page lists upcoming services from the seeded backend (read-only)
- [x] E2E: Playwright against the local backend, one smoke flow; CI updated

**Checkpoint 2.** Quentin runs `pnpm dev` and sees the seeded services.

## Phase 3: accounts

- [x] Convex Auth 2: password, address confirmed by an emailed link before the first sign-in; school domains only
      (design § 6); domain list in the `ALLOWED_EMAIL_DOMAINS` variable of the deployment
- [x] Email sending through Resend, replaced by a recorder in tests and local dev
- [ ] Field components in `src/ui/form/` take `autocomplete`, `inputmode` and `enterkeyhint`; errors show on blur
      (`:user-invalid`), submit focuses the first invalid field; no `type="number"` for a code; paste never blocked
- [x] Sign-up, sign-in, sign-out, password reset screens
- [x] `/me`: profile (name, class)
- [x] Tests: refused domain, unconfirmed account cannot sign in, role checks with real sessions

**Checkpoint 3.** Quentin signs up on the dev deployment with a real address and promotes himself in the dashboard.

## Phase 4: `menu` mode, end to end

Goal: the restaurant pédagogique works for a user and, minimally, for staff.

- [x] Staff: open a day in `menu` mode (date, menu, theme, capacity, cutoff prefilled at 10:00, prices copied)
- [x] Service page: menu, prices, remaining seats, live (v1: `src/domain/gauge.ts` for the fill thresholds,
      `src/features/calendar/` and `src/features/r1/` for layout and wording)
- [x] Booking mutation: counts per person type, total, capacity in the same transaction, one active booking per user
      per service, cutoff; tests including concurrent bookings
- [x] Booking page, also editing; cancel (v1: `src/features/booking/` and `src/domain/validation.ts` for field rules
      and wording, `src/domain/pricing.ts` for the total)
- [x] `/me`: my upcoming and past bookings
- [x] Home: own bookings marked, restaurant filter

**Checkpoint 4.** Quentin books, edits and cancels as a user, on a phone. Good moment to show Florian.

## Phase 4b: structure of the diner side

Goal: the screens of phase 4 follow design § 9 as rewritten on 25 November 2026. No new feature. The bookmarks
`ux/home`, `ux/shell` and `ux/booking` hold earlier variants of the same ideas: read them for layout, do not
merge them.

- [x] Shell: slim top bar on every page; the large header card only on the home page of a signed-out visitor
- [x] Home: agenda by day with price, seats left in words, cutoff and a visible action on each card; « Vos
      réservations » above it; a short text per restaurant below
- [x] `/:restaurant` and its calendar removed, with the calendar components nothing else uses (once the service
      page stands on its own: next step)
- [x] Service page on its own, without the calendar; a day with no service gets a real empty state
- [x] `tier` on `users` (student or staff), chosen on `/me`
- [x] Booking on the service page: one seat at one's tier in one tap, guests on demand, name and tier asked in
      place when missing; `/:restaurant/:date/book` removed for `menu` mode
- [x] The booked state of the service page: seats, amount to pay on site, cutoff, edit, cancel
- [ ] Sign-in and sign-up return to the service they came from, through the emailed link too; the « Connexion
      requise » page goes away where a redirect can replace it
- [ ] `/me`: profile and past bookings; upcoming ones live on the home page
- [ ] E2E: a first booking from a signed-out visit ends on the booked service page in at most six screens; on a
      390 × 844 screen the first bookable service of the home page is visible without scrolling
- [ ] `scripts/ux-walk.ts`: walks every screen as a visitor, a user and staff against the local backend and saves
      a screenshot and the list of actions of each, at phone and desktop width

**Checkpoint 4b.** Quentin books a first seat from a signed-out phone and counts the screens. Then Florian and,
if possible, two or three students try it.

## Phase 5: staff area

- [ ] UX pass (see « UX pass » below): what the morning screen shows first, adding a booking by hand in the dining room, the two
      print sheets (test on Safari for iPad)
- [ ] `/staff` opens on the next service, with the other upcoming days as a strip; `/staff/open` takes the
      restaurant as a field; `/staff/:restaurant` removed; public service pages link staff to the staff page
- [ ] Service screen: totals per tier, bookings list with observations, edit the service, change the cutoff
- [ ] Add a booking by hand (free text or an account), edit and cancel any booking, after the cutoff too
- [ ] Cancel a service with confirmation and count of affected bookings
- [ ] Print layout for `menu` mode; PDF test (v1: `src/features/print/`, `src/domain/print.ts`, `e2e/print-pdf.spec.ts`)

**Checkpoint 5.** Quentin runs a full day as staff. Second moment to show Florian.

## Phase 6: `items` mode

- [ ] UX pass (see « UX pass » below): a takeaway day in the agenda beside menu days, the order form with options on a phone, what
      replaces one-tap booking
- [ ] Staff: open a day in `items` mode; manage items (name, price, stock, order) and their option groups
- [ ] Service page for items with remaining stock (v1: `src/features/r2/`, `src/domain/dishes.ts`)
- [ ] Booking mutation for lines and selections: stock per item in the same transaction, unit price copied; tests
- [ ] Booking page for items with options; edit, cancel
- [ ] Staff bookings list, by-hand entry and print layout for `items` mode (per item totals for the kitchen)

**Checkpoint 6.** Quentin orders several items with options and prints the list.

## Phase 7: admin

- [ ] `/staff/users`: list, search, change role; last admin protected
- [ ] `/staff/restaurants`: name, description, default prices

**Checkpoint 7.** Folded into checkpoint 8 unless something looks off.

## Phase 8: notifications

- [ ] UX pass (see « UX pass » below): when to ask for the permission, explaining installation on an iPhone, what each message says
      and where it lands, where the settings live
- [ ] Emails: booking confirmed, booking changed or cancelled by staff, service cancelled
- [ ] Reminder before the service (scheduled function)
- [ ] New day opened, opt-in in `/me`
- [ ] Installable site (manifest, service worker, icons) and the screen explaining installation on iPhone
- [ ] Web push: subscription stored per device, sent alongside or instead of email, dead subscriptions removed

**Checkpoint 8.** Quentin installs the site on an iPhone and an Android phone and receives each notification type.

## Phase 9: import

- [ ] UX pass (see « UX pass » below): how bookings without a price or a breakdown read in the past bookings
- [ ] Import script from a Sheets export into the dev deployment, following design § 5; rerunnable; dry-run mode
      that reports counts and rows it could not place
- [ ] Screens accept imported shapes (no breakdown, no price, voucher, legacy dine-in/takeaway)
- [ ] First login attaches imported bookings by verified address; test

**Checkpoint 9.** Quentin runs the dry run on real data and reviews the report.

## Phase 10: launch

- [ ] Retention rule implemented once decided; account deletion
- [ ] Accessibility pass (axe) and a pass on a small phone
- [ ] A staff-only view of how the site is used, from the data alone (no analytics): bookings typed by staff,
      cancellations, how long before the cutoff people book, accounts that never booked
- [ ] README rewritten for v2; this folder trimmed to what is still true
- [ ] CI deploys the Convex backend and the site together from `main`
- [ ] Switch procedure and rollback written; rehearsal on a copy

**Checkpoint 10.** Quentin does the switch during a school break: production import, `v2` becomes `main`.

## Log

Newest first. Date, what, why.

- 2026-11-25: phase 4b, booking on the service page (`MenuBooking`, states from `bookingBlockState`). A profile
  without a name or a tier first gets a small form with its own « Continuer » (`users.updateProfile`), then the
  booking button: one mutation per action. The guests counters count people besides the account's own seat; the
  edit form shows the three counters as stored, since an older booking may hold no seat at the account's tier.
  `/:restaurant/:date/book` is gone; `items` mode will bring a `book` page back. The service route is now one
  file, `$restaurant.$date.tsx`, which the generator handles: the trap below is for a layout with children.
- 2026-11-25: phase 4b, service page. `/:restaurant` and the diner calendar are gone (`ui/calendar` stays for the
  staff date picker). The layout of `/:restaurant/:date` is `$restaurant.$date.route.tsx`: named
  `$restaurant.$date.tsx` without a `$restaurant.tsx` beside it, the router generator wires it to a parent that
  does not exist and every page under it is a 404, with no type error (`as any` in `routeTree.gen.ts`). An
  unknown restaurant gets an empty state on the service page, not a 404; `/aristide` alone is a 404.

- 2026-11-25: Quentin at checkpoint 1: a booking no longer copies the name, class and address of its account;
  they are read from the account. Phase 5 adds a typed name for bookings staff enter without an account, and the
  import does the same. As for the seat counter, a local backend seeded before this must have its `bookings`,
  `services` and `users` tables emptied, then `seed:demo` run again.

- 2026-11-25: Quentin at checkpoint 1: seats taken are computed from the active bookings (`convex/seats.ts`),
  `seatsBooked` is gone from the schema. Public answers keep the same shape. A local backend seeded before this
  holds services with the old field and refuses the new schema: empty its `services` table
  (`convex import --table services --replace` with an empty file) and run `seed:demo` again. The demo day that
  is filling up now has a real booking, of an account `demo@demo.invalid` that nobody can sign in to.

- 2026-11-25: UX review of the phase 4 screens, walked on a 390 × 844 phone. Found: the first bookable service
  below the fold of the home page; 12 screens for a first booking, the service picked twice because sign-up lands
  on the account page; no page for a service outside the restaurant calendar; « Mes réservations » buried in the
  account; price and cutoff absent before the form; the seat counter read as seats left on public pages and seats
  booked on staff pages. Quentin's picks, written into design § 9: bookings as a block on the home agenda with a
  slim top bar, booking on the service page, a staff area that opens on the next service plus a link from public
  pages, no restaurant pages or calendar for diners. Phase 4b carries the rework; phase 5's first steps changed.
  Three points wait for Florian (design § 3, points 10 to 12). Also seen: `/staff/pedagogique` renders an empty
  page. Not settled by the sources read: bookings block against own tab, print on Safari for iPad.

- 2026-11-25: Quentin at checkpoint 1: the schema anticipated features far down the plan (import shapes, dishes,
  push), and a schema is easy to change when the need comes. Decision: the schema holds only what phases 1 to 4
  use. Gone from it: the `items` table and the `items` variants, `allowedModes`, `notifyNewDays`,
  `pushSubscriptions`, `openedBy` and `openedByName`, `createdBy`, the `by_contact` index, and every field that
  was optional only for imported rows (`prices`, `guests`, `total` are now required; a booking always has a
  `userId`). `detail` keeps its `mode: "menu"` literal, the one trace of the union to come. The main stack was
  rebuilt to end at phase 4: the backends drafted overnight for phases 5 to 9, the import script and
  `docs/v2/switch.md` are no longer on it. They stay readable on the bookmark `draft/backends-5-9` (the tip as it
  was), and the screen drafts `draft/phase5-staff` and `draft/phase7-admin` sit on that older stack too: material
  to read when their phase starts, not branches to merge as they are.

- 2026-11-25: phase 4b, shell and home. The top bar is `SiteHeader`; the large card is `BrandCard`, rendered by
  the home route for a visitor only. The home step was split: the agenda is done, `/:restaurant` and the calendar
  stay until the service page stands without them, and nothing on the home page links to `/:restaurant` any more.
  The agenda card is `AgendaCard`; `ServiceCard` is now the card of the service page only. A full service has no
  action on its card: « Complet », where the seats left are written, is the reason. All three prices show to
  everyone until the profile has a tier. `formatParisDayTime` writes a cutoff (« jeudi 26 novembre à 10 h 00 »).
- 2026-11-25: app-side review by a separate agent, fixes applied. No « Réserver » on a takeaway day until phase 6.
  The loaders run again when a tab becomes visible and every minute while it is (`use-fresh-loaders.ts`), so
  « today » and the cutoff follow the clock. One hook derives the document title from the page's `<h1>` and moves
  the focus there after a navigation (`use-page-announcement.ts`); no title per route. `pnpm build` now fails on a
  message that is not precompiled. The skeleton says the connection is slow after 8 s. Tests went from 1055 to 922:
  pixel and colour assertions, rows restating an exhaustive type and cases tested at several levels are gone; a
  resumed tab, a failed bookings list and the password reset flow are covered. Known and left: an instant of « Ma
  réservation » on the booking page after a successful booking, before the navigation; one full Vitest run died
  with « Browser connection was closed » and passed on rerun. E2E sign-ups share one client address: Convex Auth
  allows 20 emails per address of origin and refills one every 3 minutes, so many local runs in an hour end in
  « Trop de tentatives » (seen tonight with several agents; the fix agent's own run passed 8 of 8).
- 2026-11-25: three UX explorations, each one commit on a bookmark beside the main stack, with three alternatives
  switchable by a search parameter: `ux/home` (`/?variant=`: agenda by day, week strip, restaurant columns),
  `ux/shell` (`?shell=`: big card on home only, slim bar with bottom tabs on phones, collapsing card),
  `ux/booking` (`?flow=`: one tap for oneself, inline in the card, page with a confirmation screen). They pass
  `tsc`, lint and the unit tests and have no tests of their own. A comparison page with screenshots is in the
  untracked `ux-report/index.html`. Picks to discuss: agenda with a « Vos réservations » block; bottom tabs on
  phones (`/me` then splits in two); one-tap booking, which needs a « élève / personnel » field on the profile.
  Work in parallel now happens in separate jj workspaces (`jj workspace list`), one writer per checkout.
- 2026-11-25: phase 4 screens, built by two agents in parallel (user side, staff side) and committed together: they
  share the form kit, the translations and the route tree. The booking page names the account it books for and does
  not ask for a name; an account without a name is sent to its profile first. Sign-in returns to the page that asked
  for it (`?redirect=`, in-app paths only); sign-up does not carry it yet. The staff pages `/staff`,
  `/staff/$restaurant/open` and a read-only `/staff/$restaurant/$date` exist; the open form also sets the cutoff
  as a day and a time, and warns when it is already past. E2E tests sign up with `@e2e.example` addresses and open
  days from the year 3000 on; `testing:purge` removes both before and after a run. Trap found by the E2E run only:
  with React Compiler, a `<FormattedMessage>` that takes `values` can be hoisted so that formatjs does not
  precompile it, and it then throws in a production build; such messages use `defineMessage`. No stories for the
  new feature components yet.
- 2026-11-25: v1 look restored on the v2 routes, read from `v1-react`: page frame, header with the logo, footer,
  restaurant panels, day cards, the calendar with week and month views on `/$restaurant` and
  `/$restaurant/$date`, account pages in the same panels. Not brought back: view transitions between calendar
  periods, the static skeleton of `index.html`, the logo easter egg. The home page places each service card in its
  restaurant's column on a row per date, which leaves gaps on a wide screen: one of the layouts to compare.
- 2026-11-25: backend review by a separate agent, fixes applied. `email.deliver` is the hook that was missing: it
  refuses an address outside the school domains inside the sign-up mutation, so nothing is created and nobody is
  emailed. `users.purgeUnconfirmed` runs daily (`convex/crons.ts`). The cutoff of a new service must fall on its
  day or within the 60 days before. Addresses are stored in lowercase. Left as they are, to decide: a domain removed
  from `ALLOWED_EMAIL_DOMAINS` keeps its open sessions until they expire; `services.openMenu` accepts a cutoff
  already past (a day opened late, booked by staff only), which the form should say; a password reset for an account
  whose domain is no longer allowed fails with the domain error, which tells the caller the account exists.
- 2026-11-25: Quentin on seeing the running app: the v1 look must come back. Decision « old look, new routes »:
  the v1 visual identity (header with logo, footer, day cards, calendars, form layout, read from `v1-react`) on the
  routes of design § 9, done before the phase 4 screens. Phase 2 had deleted the v1 screens as its step said and
  left bare placeholders. Phase 4 backend written meanwhile: `services.openMenu`, `bookings.book`, `update`,
  `cancel`, `mine`. A refusal is a `ConvexError` with a `code` the forms translate.
- 2026-11-24: phase 3 done. The account screens use the hooks of Convex Auth; their forms take an `onSubmit` and
  are plain components. Route tests run under `StaticSession` (no Convex Auth), so the sign-in pages themselves are
  only covered by `e2e/account.spec.ts`, which reads the emailed link from `devOutbox` with `convex run`.
  `e2e/global-setup.ts` adds the test domain `e2e.example` to `ALLOWED_EMAIL_DOMAINS` of the local backend. After
  sign-in the user lands on the home page: no return to the page that asked for the sign-in yet.
- 2026-11-24: accounts, backend. `@convex-dev/auth` 2.0.0 (2.1.0 is inside the 7-day cooldown), `@convex-dev/resend`
  0.2.10, `convex-helpers` 0.1.135 (required peer of the Resend component, approved by Quentin). What the library
  imposes: an emailed link, not a code, usable only in the browser that asked; sign-up takes an address and a
  password only, so name and class are filled in the profile afterwards; emails in fixed English, which
  `convex/email.ts` rewrites in French on the way out; no hook before the sign-up email, so the school-domain rule
  is applied when a session opens (`users.onSignIn`) and the form checks it first. Changing one's address is not
  offered. The library also has passkeys (`username-passkey`), not looked at yet. Backend tests load its WebAssembly
  password hashing through a small Vite plugin in `vitest.config.ts`, and its TypeScript test helpers through
  `convex/auth.helpers.js`. The Convex project now exists (team go10, linked to the local deployment); its region
  is still to check before a cloud deployment is created.
- 2026-11-24: phase 2 done. CI builds the site under test with `VITE_CONVEX_URL` set to the local backend, and the
  published build with the repository variable `VITE_CONVEX_URL`, which does not exist yet (phase 10). No story for
  `ServiceCard`: it holds a `<Link>` and Storybook has no router; its states are covered by the home route test.
- 2026-11-24: route skeleton. `RequireRole` guards `/staff`, the admin pages, `/me` and the booking page in the
  component, not in `beforeLoad`: the signed-in account comes from a live query. `src/live-query.ts` wraps the
  adapter's `convexQuery`, whose options type fails `exactOptionalPropertyTypes`. Playwright starts the local backend
  itself (`pnpm dev:backend --run seed:demo`); E2E and `pnpm dev` share that backend and its data for now.
- 2026-11-24: no Temporal. Safari does not ship it (Technology Preview only), so `src/domain/paris.ts` and
  `dates.ts` stay on `Intl` and UTC arithmetic. Node 26 and the Convex runtime have it; revisit when Safari does.
- 2026-11-24: v1 deleted; the tests went from 1546 to 422. An empty shell (root route, placeholder home, not-found)
  keeps every check passing. Removed packages: `msw`, `@msw/playwright`, `msw-storybook-addon`, `zustand`.
  `valibot` and `@axe-core/playwright` are unused until the routes and the E2E flows need them (knip ignores them).
  `formatEuros` still takes euros: it moves to cents with the first screen that shows a price. Convex Auth will be
  version 2 (Quentin's choice): design § 6 changes with phase 3.
- 2026-11-24: phase 1 done. Seed and public queries share a commit: the seed tests read through the queries.
  `src/domain/paris.ts` is imported by `convex/` with a relative path and must stay free of imports. Restaurant slugs
  are `pedagogique` and `aristide`; the seeded descriptions and prices (4,95 €, 6,10 €, 9,90 €) come from v1 test
  data, to confirm with Florian. `seed:demo` adds sample services for development.
- 2026-11-24: `convex-test` 0.0.72 and `@edge-runtime/vm` 5.0.0. The Vitest project moved before the access helper,
  which needs it. `convex/functions.ts` first wrapped `query` and `mutation` by hand with two casts; it now uses
  `customQuery` and `customMutation` of `convex-helpers`. Until Convex Auth (phase 3), the helper reads
  the user id from the identity subject the way Convex Auth writes it (`userId|sessionId`).
- 2026-11-24: `convex` 1.50.0 added with the schema in one commit: an empty `convex/` folder fails `tsc` and knip.
  Sessions use the account-free local backend (`CONVEX_AGENT_MODE=anonymous`, beta in the CLI). Quentin allowed
  working through phase 4 without stopping at checkpoints 1 to 3, approved `@edge-runtime/vm` for `convex-test`, and
  chose Baseline Newly available as the browser target.
- 2026-11-24: Node comes from `devEngines.runtime` in `package.json` (26.x, locked in `pnpm-lock.yaml`, downloaded by
  `pnpm install`), as in element-admin. `.node-version` and `engines` are gone; Node moved from 22 to 26.
- 2026-11-24: React rules extended in `CLAUDE.md`; lint now bans memo hooks everywhere, effects outside `use-*.ts`
  and `src/ui/`, and Base UI outside `src/ui/`. `tsconfig.json` extends `@tsconfig/strictest` 2.0.9 (same options as
  before, now following upstream).
- 2026-11-24: dependencies refreshed to the newest versions at least 7 days old (`pnpm update --latest
  --config.minimumReleaseAge=10080`, the Dependabot cooldown). Held back: `oxc-transform-react` 0.156.0
  (`@vitejs/plugin-react` 6.3.0 accepts < 0.157), `@axe-core/playwright` 4.13.0 (goes with the `axe-core` override in
  `pnpm-workspace.yaml`).
- 2026-11-24: phase 0 done. CI now triggers on pushes to `v2` (it named the old migration branch). `docs/**` stays in
  the oxlint and oxfmt ignore lists so oxfmt leaves the design and plan tables alone. Section references are stripped
  from `src/ui/`, `src/styles/`, `src/intl/`, `src/domain/paris.ts` and config files only; the v1 code that phase 2
  deletes still carries them.
- 2026-11-24: plan written. Design decisions so far in `design.md`; § 3 still provisional.
