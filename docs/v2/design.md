# Version 2: design draft

State on 25 November 2026. Working document for replacing Google Apps Script and Google Sheets with a real backend.
Nothing is coded yet. The points in § 3 wait for Florian's input and can change. Delete this file once v2 ships and
its content lives in the code and the regular docs.

## 1. Principle

Both restaurants share one model. A **service** is one restaurant open on one day, and it carries a **mode**:

- `menu`: a single menu, eaten on site. A booking counts people, at canteen prices (student, staff, external).
- `items`: several takeaway items. Each item has its own price, the same for everyone, and its own stock.

The restaurant pédagogique only opens in `menu` mode. The other restaurant opens in either mode. The server holds
the rule as a list of the slugs that may open in `items` mode (`convex/restaurants.ts`), not as a field.

Backend: Convex (transactional mutations, live queries). Check that the deployment can run in the EU region.
Hosting: GitHub Pages, unchanged. While v2 is being built, a development site runs on Cloudflare Workers (static
files, deployed by hand) against a Convex development deployment.

## 2. Schema

Money in integer cents. Days as ISO strings `YYYY-MM-DD`, Paris time. Fields marked "import" are optional so that old
Sheets rows fit (§ 5).

This is the target, not what `convex/schema.ts` holds today. The schema in code has only what the phases built so
far use; the phase that first needs a table, a field, an index or a variant of a union adds it. Until then the
shapes below are a direction, free to change.

```ts
const optionGroup = v.object({
  id: v.string(),
  label: v.string(), // "Garniture", "Sans oignons"
  min: v.number(), // 1 and 1: one required choice; 0 and n: optional extras
  max: v.number(),
  choices: v.array(v.object({ id: v.string(), label: v.string() })),
});

const prices = v.object({ student: v.number(), staff: v.number(), external: v.number() });

export default defineSchema({
  // Ours: Convex Auth only stores the id. `name` and `email` are empty strings until filled (§ 6).
  users: defineTable({
    name: v.string(),
    email: v.string(),
    className: v.optional(v.string()),
    role: v.union(v.literal("user"), v.literal("staff"), v.literal("admin")),
    notifyNewDays: v.boolean(), // opt-in: notify when a restaurant opens a new day
  }).index("by_email", ["email"]),

  // Two rows created at install time.
  restaurants: defineTable({
    slug: v.string(),
    name: v.string(),
    description: v.string(),
    defaultPrices: prices,
  }).index("by_slug", ["slug"]),

  services: defineTable({
    restaurantId: v.id("restaurants"),
    date: v.string(),
    theme: v.string(),
    note: v.string(),
    openedBy: v.optional(v.id("users")), // import: absent
    openedByName: v.optional(v.string()), // import: name typed in the old site
    closesAt: v.number(), // cutoff instant; defaults to 10:00 on the service day
    status: v.union(v.literal("draft"), v.literal("open"), v.literal("cancelled")),
    detail: v.union(
      v.object({
        mode: v.literal("menu"),
        menu: v.string(),
        capacity: v.number(), // seats taken are the sum of the active bookings, not a field
        prices: v.optional(prices), // copied when the service opens; import: absent before prices existed
      }),
      v.object({ mode: v.literal("items") }),
    ),
  }).index("by_restaurant_date", ["restaurantId", "date"]),

  // `items` mode only.
  items: defineTable({
    serviceId: v.id("services"),
    name: v.string(),
    price: v.optional(v.number()), // import: absent for a voucher dish
    legacyVoucher: v.optional(v.boolean()), // import: "ticket restaurant" dish
    stock: v.number(), // portions taken are the sum of the active booking lines, not a field
    position: v.number(),
    optionGroups: v.array(optionGroup),
  }).index("by_service", ["serviceId"]),

  bookings: defineTable({
    serviceId: v.id("services"),
    // A booking has an account or a typed identity, never both.
    userId: v.optional(v.id("users")), // name, class and address are read from the account, not copied
    createdBy: v.optional(v.id("users")), // import: absent
    name: v.optional(v.string()), // no account: typed by staff, or imported
    className: v.optional(v.string()),
    contact: v.optional(v.string()), // import only
    observation: v.string(),
    status: v.union(v.literal("active"), v.literal("cancelled")),
    detail: v.union(
      v.object({
        mode: v.literal("menu"),
        seats: v.number(),
        // import: absent on bookings older than the prices
        guests: v.optional(v.object({ students: v.number(), staff: v.number(), externals: v.number() })),
      }),
      v.object({
        mode: v.literal("items"),
        legacyServiceMode: v.optional(v.union(v.literal("dineIn"), v.literal("takeaway"))), // import
        lines: v.array(
          v.object({
            itemId: v.id("items"),
            quantity: v.number(),
            unitPrice: v.optional(v.number()), // copied at booking time; import: absent for a voucher dish
            selections: v.array(v.object({ groupId: v.string(), choiceIds: v.array(v.string()) })),
          }),
        ),
      }),
    ),
    total: v.optional(v.number()), // import: absent without prices
  })
    .index("by_service", ["serviceId"])
    .index("by_user", ["userId"])
    .index("by_contact", ["contact"]), // attaches imported bookings to accounts (§ 5)

  pushSubscriptions: defineTable({
    userId: v.id("users"),
    endpoint: v.string(),
    keys: v.object({ p256dh: v.string(), auth: v.string() }),
  }).index("by_user", ["userId"]),
});
```

### Rules the schema carries

- Seats and portions taken are computed from the active bookings, never stored (decided 25 November 2026: a
  stored counter must be kept right by every mutation that touches a booking, and drifts silently when one
  forgets). The booking mutation reads that sum and writes the booking in one transaction, and Convex retries it
  when another booking of the service lands first: two simultaneous bookings exceed neither capacity nor stock.
- Of the bookings, public pages receive that number and nothing else. No personal data leaves without a login.
- Prices are copied: restaurant → service when it opens → booking. A price change leaves the past untouched.
  Staff may change the prices of a service when opening it and until its first active booking; after that they
  are fixed, since each booking's amount was computed with them (decided without Quentin on 26 November 2026,
  cheapest to reverse: loosening it later breaks nothing).
- A service's capacity never goes below the seats its active bookings hold: the mutation that changes it reads that
  sum in the same transaction.
- Cancelling sets `status` and frees the seats; it deletes nothing. Cancelling a service sets its active bookings
  to `cancelled` in the same transaction; a past service is not cancelled.
- A day starts as a draft (decided 26 November 2026): `status` is `draft`, `open` or `cancelled`. A draft needs a
  restaurant, a date and a mode, nothing else; staff fill it in and publish it from its staff page. Publishing is
  refused without a menu (`menu` mode) or without an item (`items` mode). To everyone but staff a draft does not
  exist: public queries leave it out and answer `null` for its day, and nobody books on it, staff included. A
  published day goes back to draft only while no booking points at it, active or cancelled: a draft can be
  deleted, and a day somebody ever booked on must never be (decided without Quentin on 26 November 2026). A draft
  still holds its date: the restaurant cannot open that day twice.
- Staff create drafts one or several at a time: one restaurant, one mode, up to 60 dates in one transaction, all or
  nothing. When a date is not a day, is past, is given twice or is one the restaurant already has (drafts and
  cancelled days included), none is created and the refusal names each such date. The creator follows each day
  (decided without Quentin on 27 November 2026, cheap to reverse).
- A discarded draft is deleted, with its items, and its date is free again. It is the one deletion: a day that was
  ever published is cancelled, never deleted. Quentin may replace it with an archive later, to offer an undo.
- A service records who created it (`openedBy`) and who follows it (`followers`, account ids). The creator
  follows it from the start; any staff member follows or unfollows a day, and adds or removes a colleague.
  Following gives no right: every staff member still edits every day. It only says which days are « mine ».
- A booking of an account does not copy the person's name, class or address (decided 25 November 2026): they are
  read from the account, so a corrected name shows everywhere and personal data lives in one place. A past booking
  shows the current name and class. Only a booking without an account carries a typed name.
- Staff add a booking for a typed name or for an account, never both (the mutation's arguments are one or the
  other). A typed name may come twice on a service; an account keeps one active booking per service, whoever
  wrote it. Staff change and cancel any booking after the cutoff too; the capacity holds for them.
- An order line copies the unit price of its item, not its name nor its option labels: they are read from the item.
  An item's stock never goes below the portions its active lines hold, and an item or an option choice that an
  active order holds cannot be removed. An item's price may change at any time: each line keeps its own. A
  changed order keeps the price of an item it already held; an item added takes its price of now.
- Staff copy the items of another takeaway day of the same restaurant, of any status, onto a takeaway day that is
  not cancelled: each item comes with its name, price, stock and options, appended after the items already there,
  in its order. The copies are new items; nothing ties them to the day they came from. The page offers the 20
  latest takeaway days before the day that have items (decided without Quentin on 27 November 2026, cheap to
  reverse).
- Convex has no unique constraints: the open-a-day mutation checks the `by_restaurant_date` index, and the booking
  mutation checks that the user has no active booking on the service.

## 3. Provisional decisions, to confirm with Florian

Each row gives the current choice and what reversing it would cost.

| # | Question | Current choice | If it changes |
| --- | --- | --- | --- |
| 1 | Booking cutoff | One `closesAt` instant per service, 10:00 by default, editable by staff. After it a user can no longer book, edit or cancel; staff still can. | Cancelling open for longer, or two separate times: a second field on `services`. |
| 2 | Both modes on the same day in one restaurant | No: one service per restaurant per day. | Drop the uniqueness check; calendar and print views must then show two services. |
| 3 | Dine-in/takeaway choice and "ticket restaurant" dishes | Removed. `menu` mode replaces the voucher; `items` mode is takeaway. | Put a choice back on the `items` booking. |
| 4 | Limit in `items` mode beyond per-item stock | None. | An order cap or pickup slots: new fields on `services`. |
| 5 | Item options (filling, ingredient left out) | No effect on price, carried by the item. | A paid extra: a price per choice in `optionGroup`. |
| 6 | Options, or a choice between menus, in `menu` mode | Not modelled. | Same price and capacity: `optionGroups` on the `menu` service and a tally of choices on the booking. Different prices or capacities: rethink. |
| 7 | Several bookings by one person on one service | One, which they edit. They add their guests to it, externals included. | Drop the check; "my booking" becomes a list. |
| 8 | Notifications | By email, to the account of a booking only (a name typed by staff has no address): confirmation when the account books or staff book for it; a change or cancellation by someone else than the account; the service cancelled; a reminder before the service. Nothing when the account changes or cancels its own booking. New day opened: opt-in. | Adjust the event list; no schema impact. |
| 9 | Who can create an account | School addresses (MBN, académie). An external comes as a guest. | Open sign-up: abuse protection, approval by an admin. |

| 10 | How people look for a meal | By day: one agenda for both restaurants, the restaurant shown on each card and offered as a filter. No page per restaurant, no calendar on the diner side (§ 9). | By restaurant: the filter becomes two tabs, or each restaurant gets its page back. |
| 11 | Booking one seat for oneself | One tap, at the price of the account's own tier. The profile says student or staff (`tier` on `users`, asked with the name). | No tier on the profile: the booking always shows the three counters. |
| 12 | Meal time | Not modelled; staff type it in the note. | Shown on cards and bookings: a field on `services`, with a default per restaurant. |
| 13 | Measuring visits (§ 8, telemetry) | On for everyone, session recording included, with a notice at `/privacy` and a way to refuse per device. No consent asked first; the school has not reviewed the wording. | Consent first: `cookieless_mode: "on_reject"` in `src/telemetry.ts` and a banner; recording then starts only once accepted. |

Also for Florian: reminder the day before or the morning of the service; print layouts for each restaurant.

## 4. Decisions made

- Login is required to book. Calendar, menus, prices and remaining seats stay public.
- Three roles: `user` books and manages their own bookings; `staff` opens days, sees and edits all bookings of both
  restaurants, adds bookings by hand; `admin` assigns roles and edits restaurant texts and default prices.
- Every account starts as `user`. An admin promotes it.
- A staff member adding a booking by hand types a name or picks an account. A picked user sees and edits that booking
  like their own.
- Cancelling a service deletes nothing: after a confirmation that states how many bookings are affected, the service
  and its bookings become `cancelled` and each person is notified.
- Restaurant names, descriptions and default prices: a small admin-only screen. A new default applies to services
  opened afterwards; an open service keeps its copied prices.
- School SSO (CAS, MBN) remains the goal. The schema does not depend on the sign-in method; signing up with the MBN
  address lets a later CAS login find the account by email.

## 5. Importing the Sheets data

The whole history goes into the same tables. The "import" fields exist for that, and every screen must accept them.

- R1 days → `menu` services; R2 days and their dishes → `items` services. `openedByName` takes the typed name.
- R1 bookings without the student/staff/external breakdown: `seats` only, no `guests`, no `total`.
- "Ticket restaurant" dish: `legacyVoucher`, no `price`.
- R2 bookings: the old sheet writes one row per dish, with no order id. The import groups into one booking the rows
  sharing date, name, contact, class, mode, observation and booking day. Two separate orders by one person on the same
  day merge.
- No imported booking has an account. At first login, bookings whose `contact` equals the verified address lose their typed identity and get the
  new account's `userId`.
- Imported `closesAt`: 10:00 on the service day.

## 6. Sign-in

Until CAS: an address and a password, with Convex Auth version 2 (decided 24 November 2026; version 1, which had
one-time codes, only gets security fixes).

- Sign-up asks for an address and a password, then emails a link. The account can sign in once the link is opened,
  and the link only works in the browser that asked for it. A forgotten password is reset the same way.
- Name, tier (student or staff) and class are not part of sign-up. Booking asks for the missing name and tier in
  place, on the service page, and saves them to the profile with a button of their own before the booking button
  shows (one mutation per action); the profile page edits them later.
- Signing in or up from a service returns to that service, through the emailed link too.
- Only an address of the school domains can hold an account (§ 3, point 9). The server refuses any other address
  where the emails leave (`email.deliver`), which undoes the sign-up, and again each time a session opens. The form
  checks the domain before sending.
- An account can book only once it can sign in, so only with a confirmed address. Attaching the history (§ 5)
  depends on it.
- The emails of the library are in English and cannot be configured yet: `convex/email.ts` rewrites them in French
  before they leave. Sending goes through Convex's Resend component.
- An account cannot change its address for now.
- Passkeys: the library has a passkey method. Not evaluated yet.

## 7. Access rules

The server checks the role in every Convex function, through one shared helper. Hiding a button protects nothing.

| Action | Anonymous | `user` | `staff` | `admin` |
| --- | --- | --- | --- | --- |
| Read restaurants, services, items, prices, remaining seats and portions | yes | yes | yes | yes |
| Read `openedBy`, `openedByName` | no | no | yes | yes |
| Read bookings | no | own | all | all |
| Book for oneself (one active booking per service) | no | before `closesAt` | yes | yes |
| Edit or cancel one's own booking | no | before `closesAt` | yes | yes |
| Add a booking for someone else, as free text or attached to an account | no | no | yes | yes |
| Edit or cancel someone else's booking | no | no | yes | yes |
| Read a draft service and its items | no | no | yes | yes |
| Read `followers` | no | no | yes | yes |
| Create drafts, one or several at once; edit, publish or discard a draft; edit a service; follow a day; manage its items, copy those of another day; change `closesAt` | no | no | yes | yes |
| Cancel a service | no | no | yes | yes |
| Print the lists | no | no | yes | yes |
| Edit a restaurant's name, description and default prices | no | no | no | yes |
| Edit one's own profile (name, class, notifications) | no | yes | yes | yes |
| List accounts, assign roles | no | no | no | yes |

Details:

- Public queries return objects built field by field. They never return a `bookings` document or a staff-only field.
- Staff write after `closesAt`; capacity and stock apply to them too.
- An admin cannot remove their own role if they are the last admin.
- The first admin signs up like anyone else, then sets their `role` by hand in the Convex dashboard. No code for it.

## 8. Frontend and rollout

- Same repo and stack: toolchain, design tokens and base UI components stay. Screens, routes, state and data code get
  rewritten for the new model wherever that is simpler. The old spec (`docs/spec/`), the parity scenarios and the
  Apps Script-era rules of `CLAUDE.md` (local copy, etag, staff password in memory, `requestId`) stop being binding;
  `CLAUDE.md` needs a rewrite when v2 work starts.
- The look stays: the v1 visual identity (the logo, the three-colour bar, restaurant colours, type, day cards,
  form layout) carries over to the v2 screens. The large header card shows on the home page of a visitor who is
  not signed in; every other page has a slim bar. The week and month calendar is not used on the diner side. What changes is the structure. The "mode collègue" (one page with
  panels toggled by search params, inherited from the vanilla JS site) goes away: staff and admin features become
  real routes and screens.
- Data: Convex through its TanStack Query adapter.
- Email (sign-in codes, notifications): Resend. Needs a sender domain.
- Tests: backend functions (capacity, stock, access rules, cutoff) in Vitest with `convex-test`; components against
  mocked query data; a few Playwright flows against a local Convex backend.
- Language: commits, PRs, `CLAUDE.md` and developer docs in English from v2 on. Displayed text is written in French.
- Display languages: French, the default and the source of every text, and Alsatian (Bas-Rhin, Orthal spelling,
  `<html lang="gsw-FR">`), for the diner side, the staff area and the print sheets. The choice is per device: a
  quiet switch in the foot of every page stores it in `localStorage` and reloads the page, so one `intl` is created
  at startup for the chosen language. Alsatian formats numbers, lists and plurals with German data (`de`: « 12,50 € »,
  `one` is exactly 1), because the browsers' `gsw` data is Swiss German or missing; names of days and months come
  from messages in both languages. Alsatian is a bonus, not a priority: a message that its catalogue,
  `translations/gsw.json`, lacks shows in French, and a new French message needs no translation. A test only
  refuses a translation that would break (other arguments, a message French no longer has). Emails stay French.
  Texts typed by staff (restaurant descriptions, menus, dishes) and messages from the server are not translated.
- Notifications: web push from day one, email for everyone who has not enabled it. The site becomes installable, with
  a screen that explains how to install it and turn notifications on (required on iPhone).
- Switch: build v2 alongside, import the Sheets data, replace the site in one go during a school break. The old site
  stays tagged for rollback.
- Telemetry: PostHog, EU cloud (decided on 28 November 2026). One module on each side holds it
  (`src/telemetry.ts`, `convex/telemetry.ts`), and both stay silent without a project key, as in tests and local
  builds. The browser sends page views, clicks, web vitals, the errors nobody expected (a refusal of the backend is
  not one) and a recording of the session in which every text and every input is masked before it leaves the
  device. The backend sends what was booked, ordered or cancelled, after the mutation commits; the mutation takes the
  id of the browser's PostHog session (`session`, read by `telemetrySession()` when it is sent), which ties the event
  to the visit and its recording. A browser that measures nothing (refused on `/privacy`, PostHog blocked or not
  loaded) sends `null`, and the backend then records nothing: a refusal on a device covers both sides. A call by an
  AI agent (§ 11) is recorded whatever a device said, marked `via: "agent"`. An account is known
  by its Convex id and its role: no name, address, class or observation is sent, and a test of each side says so.
  Feature flags are read through the same modules; a flag only shows or hides, the rule behind it stays on the
  server. « Signaler un problème » in the foot of the page opens PostHog's support widget, and shows while the flag
  `report-a-problem` is on. Everything is on for
  every visitor, with a notice (`/privacy`) where a device can refuse, and no consent banner: § 3, point 13.

- Handover: once the app is mature, Florian maintains it with Claude, in French. The architecture has to make that
  safe: rules enforced on the server and by tests and lint, not by convention. Developer docs get a French pass then.

## 9. Routes

Decided on 25 November 2026 after an audit of the phase 4 screens on a phone. Diners think by day, not by
restaurant (§ 3, point 10), and the first screen must show what is open.

```
/                              agenda of open days of both restaurants, as a list by week, later months folded,
                               under a ribbon of the open dates; restaurant as a filter. Signed in: « Vos
                               réservations » (the soonest three) above it
/:restaurant/:date             the service: menu or items, prices, seats left, cutoff. One books or orders here;
                               the booking then shows as a ticket above, with change and cancel (`ticket`,
                               `change` in the URL). Staff also see a link to the staff page of the day
/:restaurant/:date/book        redirects to the day page (the order form lived here until 27 November 2026)
/me                            profile, notification settings, past bookings, connected AI agents, sign out
/connect                       allow or refuse an AI agent that asks to act for the account (§ 11)
/privacy                       what the site measures, and the button that refuses it on this device

/staff                         the planning: the next service pinned on top, then every day of both restaurants,
                               drafts included, as a list by week (default) or a month calendar (`view=month`)
/staff/:restaurant/:date       one day: totals, bookings, add by hand, print, edit or cancel; the days around it as
                               a strip
/staff/:restaurant/:date/edit  edit the service
/staff/:restaurant/:date/cancel
                               cancel the service, after a confirmation that counts its bookings
/staff/:restaurant/:date/add   add a booking by hand: a typed name, or an account found by that name
/staff/:restaurant/:date/bookings/:id
                               change anyone's booking
/staff/:restaurant/:date/print the sheets to print (dining room or pick-up, kitchen), previewed on screen;
                               `?sheet=` shows one alone
/staff/:restaurant/:date/items/copy
                               takeaway day: the earlier takeaway days of the restaurant with their dishes, each
                               with « Reprendre », which appends its items and returns to the day
/staff/open                    « Nouveau jour », from the planning: restaurant, mode, and one day or several picked
                               in a month calendar (past days and those the restaurant has are disabled, weekends
                               quieter), each a draft. One day leads to its staff page; several to the planning on
                               the first, with « N brouillons créés »
/staff/users                   (admin) roles
/staff/restaurants             (admin) texts, default prices
```

- Navigation is a slim top bar: the site name leads home, the account on the right, « Équipe » for staff. No tab
  bar: a diner has two destinations.
- The service page states what one needs to decide: day, restaurant, menu, the price of
  one's tier (all three for a visitor), seats left, the cutoff as a day and a time, and a visible action. The rows
  of the agenda say less: see « The diner side » below. Seats
  left are written in words (« 8 places restantes ») and stressed only when few remain. Staff screens count the
  other way, seats booked out of capacity, and say so (« 22 / 30 réservés »). A published takeaway day counts its
  active orders instead (« À emporter · 3 commandes » in the planning, « 3 commandes » in the strip; the month
  keeps « Emporter », no count fits its cell); a takeaway draft counts its dishes, what it still lacks (decided
  without Quentin on 27 November 2026, cheap to reverse). The count is computed from the bookings by the staff
  list of days, like the seats; no public answer carries it.
- Booking in `menu` mode is one button for one seat at the account's tier. « Ajouter des invités » opens the three
  counters in place. Without an account the button leads to sign-in and comes back (§ 6).
- A booking has no page of its own: the service page of a booked day is the confirmation, the view and the target
  of notifications. It states the seats, the amount to pay on site and until when the booking can change.
- Ordering in `items` mode happens on the day page (Quentin, 27 November 2026; until then it was a page of its
  own, `/book`): see « After Quentin compared the variants » below.
- The diner side after its UX review (27 November 2026; Quentin gave a free hand on the agenda short of a calendar
  or a page per restaurant, and asked for fixes without waiting: everything here was decided without him and is
  cheap to reverse; `notes-diner-ux-review.md` has the findings and the variants he has yet to choose from):
  - The agenda is a list by week: week separators (« Cette semaine », « Semaine prochaine », « Semaine du
    7 déc. »), each date once (« Aujourd'hui », « Demain », or the date, its year only beyond twelve months), one
    compact row per restaurant open that day in the order of the restaurants, each in its colour. On a wide screen
    the date has its column and each restaurant always the same one, named in the week separator.
  - A row says the restaurant, « Sur place » or « À emporter », the theme, the menu or the item names (with
    « N restants » when three or fewer, « épuisé ») on three lines at most, the price at the account's tier or
    « dès », the seats left only when fewer than half, the cutoff without the date while one can act (« Jusqu'à
    10 h 00 le jour même »), and the action drawn at its end. The whole row is one link to the service page on
    both kinds of day (a row opens its day), named « date, restaurant, mode : action ». A service one cannot act
    on (closed, full, sold out) is one quiet line.
  - The week of the first service one can book and the two after it show in full, longer until three services to
    book show, plus the rest of that month when it is three services or fewer. Each later month is one line
    (« Décembre 2026 · 4 services, du 16 au 19 déc. · Afficher ») that unfolds in place; the unfolded months are
    kept in the URL (`months`).
  - « Vos réservations » names the soonest three bookings to come, each a link to its service, then « Voir les
    N autres » (`bookings=all`); four show at once. Each booking is also marked in its row (« ✓ Réservé ·
    1 place »).
  - « Prochains services », at the top of a service page, returns to the agenda as this tab last showed it
    (filter, unfolded months), on the row of that service; a service page reached from elsewhere leads to the
    plain agenda. The URL of a service page carries no state. « Les restaurants » stays below the agenda.
  - One name per act on both kinds of day: « Modifier ma réservation » / « Modifier ma commande »; « Ne rien
    changer » and « Garder ma commande » give up a change; « Annuler ma réservation » / « Annuler ma commande »
    sit in a zone of their own at the foot of the booking, under a rule and a sentence, and ask a second step
    without a timer (« Oui, annuler ma réservation », « Garder ma réservation »). Changing a menu booking replaces
    its summary with the form.
  - A service page says what is true for its state. Cancelled by staff: no seats, prices or cutoff, and the
    account's booking named as cancelled with nothing to pay. Past the cutoff: « Les réservations en ligne sont
    closes depuis le … », no seats or portions counted for someone who cannot book (staff still can and still
    see them), and for an account with a booking, to tell the restaurant's team. Full: said once. After the
    account cancels, the page says so, while it stays open, and offers to book again. The cutoff is said once per
    page: in the facts when one has not booked, at the foot of the booking when one has.
  - The order form refuses an empty order on submit (« Choisissez au moins un plat. ») like the other forms; its
    button names an amount only once something is chosen; « Ajouter avec d'autres choix » waits for a first choice.
  - Sign-in and sign-up say what for, from the page one comes back to (« Connectez-vous pour réserver le … »);
    their loaders read that day's service to say « réserver » or « commander ». A visitor's service page adds
    « Déjà réservé ? Connectez-vous pour voir votre réservation. », for whoever arrives from an email.
  - `/me` opens on the profile; past bookings follow, ten at a time (`past`), with one line pointing to the
    upcoming ones on the home page.
  - A toast shows in the top bar, on both sides; cancelling one's booking has none, the page says it. Targets are
    at least 44 px on a narrow or touch screen (`--control-height`), held by a test over the diner routes. The
    actions of a form or a card stack full width under 640 px and sit in a row above (`Actions`). The emails call
    a takeaway order a « commande » and carry the note of the day.
- After Quentin compared the variants (27 November 2026; « Quentin »: his choice, the rest decided without him,
  cheap to reverse). It replaces what the block above says of the booked state, the order form, the rows and
  « Les restaurants »:
  - The booking is a ticket above the service card, one line by default that unfolds (Quentin): « Votre
    réservation » or « Votre commande », a state chip (Confirmée, Annulée, Service annulé) and « 1 place ·
    4,95 € sur place ». Unfolded: the lines, the amount to pay on site, until when it can change, the change
    link, and the cancel zone at its foot. It repeats neither the date nor the restaurant; once it shows, the
    card drops the prices and the seats or portions left.
  - The ticket opens on its own right after booking, ordering, changing or cancelling, while a booking changes,
    when the service was cancelled under it, and past the cutoff until the day is over. Otherwise it is folded,
    and the account's choice is kept in the URL (`ticket=open|closed`); each act clears `ticket` and `change`.
    A booking the account cancels shows as an « Annulée » ticket while the page stays open; a later visit shows
    none. Emails link the plain day page.
  - The fold may be animated (Quentin). It is a CSS grid-row transition, as is the cancel zone sliding to its
    question, not a view transition: those cross-fade snapshots and block input. A test samples every frame.
  - Ordering happens on the day page (Quentin): the list of the day is the form, each portion of an item with
    options has its row of choice pills, a bar stuck to the bottom of the screen holds the count, the amount and
    « Commander », and « Votre commande » shows the order as it will read before sending. A required choice not
    yet made is marked at once (« à choisir » on the row, « N choix à faire » in the bar) and becomes an error
    only once one sends (Quentin). Portions with the same choices merge when sent: what the server receives did
    not change. − removes the last portion of an item. The stock line counts what + can still add. The bar sticks
    only while something is chosen or an order is changed. Changing an order turns the list back into the form
    (`change=true`), with « Garder ma commande » under the bar. Staff keep their own order form.
  - The footer's sentence about live counts shows only while the page counts seats or portions.
  - A row of the agenda (his answer: « your call »): each takeaway item on its own line with its price, and its
    stock when low (four and a count beyond five items); a menu row shows the three prices to whoever has no
    tier, the account's own price otherwise; seats left always, stressed under half.
  - Above the list, a ribbon of every open date of the term to jump down the list (Quentin; details without
    him): folded months included, filtered like the list, one line that scrolls sideways on every screen, never
    wrapped, so that it stays a timeline and not the calendar § 3 rules out. A date shows its weekday (« Auj. »),
    its day, a mark per restaurant (faint when nothing can be booked, a check when booked), the month above its
    first date. It links to its place in the list and unfolds its month on the way; the date in the address is
    ringed. It does not stick to the top.
  - The card a visitor sees at the top names each restaurant in its colour with its description, and « Les
    restaurants » under the agenda is gone (Quentin). A signed-in account no longer sees those sentences.
  - « Vos réservations » draws each booking as its folded ticket, led by its date and restaurant in place of
    « Votre réservation » and ended by « › »: one look for a booking wherever it shows. The whole line leads to
    the service page with the ticket unfolded (`ticket=open`), as does a row of the agenda the account booked.
  - A required choice not yet made is an error only on a portion that was there at the last send; a portion
    added since says « à choisir » until the next send.
  - While the home page loads it shows in its own shape (the card of the site for a visitor, the title and
    filter, the ribbon, a week, dates and rows), so that the title and the first row do not move when the data
    arrives. A page opened on an anchor waits for its fonts, 1.5 s at most, so that a link to a row of the agenda
    lands on it; any other page shows at once.
- The staff page of a draft says so at its top (« Brouillon : invisible pour les usagers »), with « Publier » and
  what is still missing, and « Supprimer le brouillon ». Days the staff member follows are marked wherever days
  are listed. « Mes jours » and the restaurant are filters of the planning, kept in the URL.
- The staff area is a hierarchy: the planning, a day, an action on that day (decided 27 November 2026, after
  Quentin found the first planning confusing; the points marked « Quentin » are his, the rest decided without him):
  - The planning is the home of the staff area, `/staff` (Quentin). Its title line holds the « Liste / Mois »
    toggle and « Nouveau jour », a button (Quentin), not a tab. Under it, the next service is pinned in both views
    (Quentin): « Prochain service », the soonest published date from today on, written once, with one line and
    one link per restaurant open that date (the whole card is the link when there is one), each with the
    restaurant in its colour, the fill and « Suivi » when the account follows it. When the account follows a later
    published day and none of that date, a smaller card « Votre prochain jour suivi » sits beside it, or under it
    on a phone (rule decided without Quentin on 27 November 2026, cheap to reverse). The filters do not change
    them. Nothing is pinned when no published day is coming.
  - The filters sit on the planning only. A day page has none (Quentin): its strip shows every day of both
    restaurants; the filters stay in the URL, so that the way back to the planning keeps them.
  - The tab bar of the staff area exists for admins alone: « Planning », « Comptes », « Restaurants ». A staff
    member has one destination and no tab bar. « Planning » is the current tab on the planning, on `/staff/open`
    and under every day.
  - Each page under a day (edit, cancel, add, a booking, an item, print) opens with a link back up to the day,
    « ← mar. 6 oct. · Aristide », named in full for a screen reader and left out of print. That link is where the
    page says its day: no kicker repeats it above the title (decided without Quentin on 27 November 2026). `/staff/open` opens with
    « ← Planning ». Discarding a draft lands on the planning on its date.
- How staff browse days (decided 27 November 2026; the views kept by Quentin; the tap rule and the rule for a date
  where both restaurants open decided without him, cheap to reverse):
  - The planning (`/staff`) is where one browses a term. Two views, switched like a calendar app's and kept in
    the URL across the staff area (`view`): « Liste », whole weeks with one row per date, a past empty
    weekday as a quiet « Rien de prévu » row, earlier and later weeks on demand; and « Mois », a month grid whose cells carry one mark per restaurant (drafts dashed, cancelled days hatched,
    followed days ringed), beside or below the week of the picked date, drawn with the same rows as the list.
    Tapping a date of the grid always picks it, never opens a day: days open from the rows.
  - Refinements decided without Quentin on 27 November 2026 from his review list, cheap to reverse:
    - The list opens on today: without `from` in the URL, the past dates of this week fold into one quiet line,
      « 2 jours passés cette semaine », a link that sets `from` to this Monday. With `from` (« Semaines
      précédentes », the way back from a past day) every date shows. Nothing folds on a Monday.
    - A week with nothing planned (after the restaurant filter) is one row, « Rien de prévu cette semaine », then
      the quiet « + Aristide » links of its Monday, or of today once the Monday is past; none for a past week.
      « Mes jours » keeps « Aucun jour suivi cette semaine. ».
    - One way to create a day from the planning (Quentin, 27 November 2026): every date from today on, in the list
      and in the week of the month, ends with a quiet « + Aristide » per restaurant the filter leaves that has no
      day that date, to « Nouveau jour » with the restaurant and the date chosen; a date with nothing planned shows
      only those. Not with « Mes jours », not on a past date, where an empty weekday says « Rien de prévu ».
    - A draft is drawn dashed. Where the dashed line is a thick bar (its restaurant's colour on a card, a chip, a
      mark of the month), the dashes are fine and square, painted with a repeating gradient
      (`--draft-dash`, `--draft-dash-period`); thin outlines stay natively dashed.
    - On a phone the month shows the picked date first under the grid, then the rest of its week, then the
      legend; a wide screen keeps the week beside the grid in date order and the legend under the grid. One
      order in the page (CSS `order` moves the picked row on a phone).
    - The strip: on a phone « ‹ Planning » is a slim line above the days, and both restaurants of a date stack
      in their card; on a wide screen it is a plain narrow cell, and the two sit side by side.
  - A day page shows a strip above the day: the four weeks around it (the week before to two weeks after), opened
    on it, past days faded. « ← Planning » stays fixed at its left while the days scroll, and leads to the planning
    on that date in the view one left. The strip is the context of one day, not a way to browse a term.
  - The unit of browsing is the date. When both restaurants open on the same date, they show under one date in the
    order of the restaurants, each in its colour: one head and two rows in the list, two marks in a cell, one card
    holding two links in the strip, so that the other restaurant of a day is one tap away. A service page stays
    one restaurant on one day; there is no page of a date.
- The staff page of a published day (decided without Quentin on 27 November 2026, cheap to reverse): right under
  its title, whether online booking is open, « Réservations en ligne ouvertes jusqu'au jeudi 8 octobre à 10 h 00 »
  or « … fermées depuis le … » (« Commandes » on a takeaway day), from the instant the page loaded; nothing on a
  draft, a cancelled or a past day. « Ajouter une réservation » (« Ajouter une commande ») and « Imprimer » sit on
  the title line of the list, above it. « Annuler le service » sits apart at the very bottom, after the followers,
  under a rule and a sentence saying who is told. « Supprimer le brouillon » stays beside « Publier » in the
  draft's panel: it is not among routine buttons, and it asks a second tap.
- Staff pages are a separate area because they show other people's bookings; public pages are the same for
  every role except the link to the staff page.
- Not kept: `/:restaurant` and its calendar. A short text about each restaurant sits below the agenda.

## 10. Open

- Retention of personal data: how long bookings keep names and contacts, account deletion. To settle before launch.
- Sender domain for Resend.

## 11. AI agents (MCP)

Decided with Quentin on 28 November 2026. An account can connect an AI agent (Claude, ChatGPT, a coding agent) to
the site: the agent then reads and acts as that account, through tools, over the Model Context Protocol.

- The endpoint is `https://<deployment>.convex.site/mcp`, served by the Convex component `@convex-dev/mcp`
  (`convex/mcp.ts`, routes in `convex/http.ts`). The component is also the OAuth 2.1 authorization server: discovery,
  dynamic client registration, PKCE, rotating refresh tokens, tokens stored hashed. It is an alpha
  (`0.1.0-alpha.7`, pinned): an update is read before it is taken.
- Connecting: the agent sends the person to `/connect?request=…` on the site. They sign in as usual, see who asks
  and for what, and allow or refuse. `/me` lists the connected agents and disconnects one. The consent page refuses
  to show inside a frame.
- A connection never has more rights than its account. The role is read again on every call, with the check the
  screens use, so demoting an account takes effect at once. Scopes only narrow what the role allows:

  | Scope | Role needed | What the tools do |
  | --- | --- | --- |
  | `bookings:read` | any account | restaurants, open days, a day, one's own bookings and orders |
  | `bookings:write` | any account | book, order, change, cancel, for oneself |
  | `staff:read` | `staff` | every day, drafts included; the bookings and orders of a day; find an account |
  | `staff:write` | `staff` | create drafts, edit a day and its items, publish, unpublish, cancel a day; add, change or cancel anyone's booking or order |
  | `admin:read` | `admin` | list accounts |
  | `admin:write` | `admin` | assign roles, edit a restaurant's texts and default prices |

- A tool and the screen that does the same thing run one handler: the rules of § 7, capacity, stock and the cutoff
  apply to an agent exactly as to a person. A tool acts for the connected account only; no argument names whose
  bookings are touched. Each tool declares what it returns, and nothing else reaches the agent.
- Not offered: the device flow (an agent that starts from a pasted address), API keys made by a user, following a
  day, reordering or copying items, discarding a draft, editing the profile. An operator can make a key for an
  account with `convex run mcp:createApiKeyForUser`; tests use that.
- Known risk, accepted: names and observations typed by diners reach a staff agent as text, and an agent that also
  holds `staff:write` or `admin:write` could be talked into acting on it. The consent page warns on write scopes;
  a careful staff member connects a read-only agent. The MCP endpoint itself is not rate limited by the component
  yet.
- A connection outlives the session that approved it: signing out or changing the password does not disconnect an
  agent. Disconnecting is done in `/me`.
- What agents do is measured in PostHog's MCP Analytics (decided on 30 November 2026). The component has no hook
  and PostHog's SDK does not fit it, so `served` (`convex/mcpTool.ts`), which every tool goes through, sends one
  `$mcp_tool_call` per call by hand: the tool, how long it took, whether the app refused it and with which code,
  the name the client announced, under the id of the account. Never the arguments nor the result. A failure that
  is not a refusal is also reported as an error, without its message, which can quote the arguments. The session
  of an agent is a hash of its connection and the day: the endpoint is stateless. A call the component refuses
  before the tool runs (unknown tool, arguments of the wrong shape, missing scope) is not recorded. The site
  records `agent_allowed`, `agent_refused` and `agent_disconnected` from `/connect` and `/me`.
