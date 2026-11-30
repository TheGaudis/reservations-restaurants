# Version 2: plan and tracking

What to build is in `design.md`. This file says in what order, and tracks where we are.

## How to use this file

Starting a session with no context:

1. Read `CLAUDE.md`, `design.md`, then this file.
2. Find the first unchecked step. Check the log at the bottom for anything left half-done.
3. Do the steps in order. One step is one commit on top of `v2`; tick its box in the same commit.
4. At a **Checkpoint**, stop. Tell Quentin what to try and how, and wait for his go-ahead before the next phase.
   Once he approves, move the `v2` bookmark to the last commit he reviewed. An « Unattended run » section below,
   when there is one, replaces this rule and gives the order of the work.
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

## Unattended run: night of 25 to 26 November 2026

Quentin is away and answers nothing until the morning. A session that starts with no context reads `CLAUDE.md`,
`design.md` and this file, then works down the list below from the first unticked box. Delete this section once
Quentin has read the report.

### Rules of the run

- Do not stop at a checkpoint and do not ask a question. Where a choice is Quentin's, take the option that is
  cheapest to reverse, write it under « Choices made without Quentin » below, and go on.
- Never: move the `v2` bookmark, push, touch a production deployment, add a package (skip the step that needs
  one and say so), modify `.claude/`, delete a row of `users` on the cloud deployment.
- One writer per checkout. The main session orchestrates and reviews; it gives each step to one subagent at a
  time in this checkout, with a `model`: `opus` for implementation, `sonnet` for research, screenshots and
  mechanical edits. Two steps at once only in separate jj workspaces.
- One step is one commit. `pnpm check` passes before it
  (`PLAYWRIGHT_CHROMIUM_EXECUTABLE=/run/current-system/sw/bin/google-chrome pnpm check`), and the main session
  looks at screenshots at 390 × 844 and 1280 × 900 before accepting a screen. A step that fails twice is left
  unticked with a line in the report, and the run moves to the next step that does not depend on it.
- The local backend: Quentin's `pnpm dev:backend` may no longer be running. After a change in `convex/`, run
  `CONVEX_AGENT_MODE=anonymous pnpm dev:backend --once`, or keep one `pnpm dev:backend` in the background. It
  needs `SITE_URL` and `ALLOWED_EMAIL_DOMAINS` (both are set on the existing local backend).
- After each commit that changes what the site shows or how the backend behaves: `pnpm deploy:cloudflare`
  (https://reservations-restaurants.sandhose.workers.dev, Convex cloud deployment `dev/cloudflare`, key in the
  git-ignored `.env.cloudflare.local`). That deployment holds Quentin's admin account and sends real emails.
  A schema change must accept the rows already there: add fields as optional. If the push is refused, do not
  empty a table: stop deploying, say so in the report, and keep working locally.
- New screens keep the look of the existing ones and follow design § 9. No stories were written for
  `AgendaCard`, `UpcomingBookings` and `MenuBooking`: a step below adds them, and new components get theirs.

### Order

Phase 4b, what is left:

- [x] Sign-up returns to the service it came from, through the emailed link too (the link only works in the
      browser that asked, so the browser can remember the target). « Connexion requise » pages go away where a
      redirect to sign-in can replace them
- [x] `/me`: profile and past bookings only; upcoming ones live on the home page
- [x] Home: a short error line with a retry when the bookings fail to load, in place of a missing section
- [x] A fresh backend: the first push fails while `SITE_URL` is unset (Convex Auth wants absolute URLs), and
      `e2e/global-setup.ts` sets it only after the backend is up. Make `pnpm test:e2e` and CI work from an empty
      `.convex` folder, without bringing back a localhost default on a deployed backend
- [x] The two E2E checks and `scripts/ux-walk.ts` (the last two boxes of phase 4b below)
- [x] Stories for `AgendaCard`, `UpcomingBookings`, `MenuBooking` (one rendered state each)
- [x] Phase 3 leftover: `autocomplete`, `inputmode`, `enterkeyhint` on the field components, errors on blur

Phase 5, staff area. The UX pass is done here, from the research of 25 November, so no question is needed:

- The landing page `/staff` is the next service, both restaurants mixed, soonest first: totals at the top
  (seats booked out of capacity, by tier, number of observations), then the bookings with their observations
  inline, then « Ajouter une réservation » and « Imprimer » on that same screen. The other upcoming days are a
  strip above. Reservation tools open on the day's list, not on a menu of sections.
- No mode switch. Staff book for themselves through the public pages; a public service page shows them a
  « Gérer » link to `/staff/:restaurant/:date`.
- Opening a day: capacity, prices and cutoff prefilled from the restaurant; « Reprendre un jour précédent »
  copies the menu fields of a past service; the date and the menu stay empty by default.
- Print: a print stylesheet, two sheets. Dining room: names in alphabetical order, seats, tier, observation, a
  box to tick. Kitchen: totals by tier and the observations gathered. Both carry the service, the totals and
  « imprimé le … à … ».
- Cancelling a service: a confirmation that states how many bookings it cancels, buttons named after the outcome
  (« Annuler le service » / « Garder le service »). Cancelling one booking: a light confirmation naming the
  person.
- A booking typed by staff for someone without an account: `userId` becomes optional and the booking carries a
  typed `name` (design § 2). One or the other, never both.
- Material to read, not to merge: bookmarks `draft/backends-5-9` (backend of phases 5 to 9) and
  `draft/phase5-staff` (screens). Both predate three decisions: seats are computed (`convex/seats.ts`), a booking
  does not copy the identity of its account, staff are an allowlist (`isStaff`).

Then the boxes of « Phase 5 » below, in order, skipping its UX pass box (tick it with this section as its
record).

Phase 7, admin: the two boxes below. Material: bookmark `draft/phase7-admin`.

Phase 8, emails only: booking confirmed, booking changed or cancelled by staff, service cancelled, reminder the
evening before at 17:00 (provisional). No push and no installable site: their packages are not approved.

The UX pass of phase 8, for the emails (permission prompts and installation wait for push). Every email is plain
text, from the site's sender, to the confirmed address of the account of a booking, in French; it opens with
« Bonjour, » and ends with « Les restaurants pédagogiques du lycée Aristide Briand ». It lands in the mailbox; its
link opens the page of the service, which shows the booking (design § 9). The subject names the restaurant and the
day without the year (« Restaurant Pédagogique, mardi 6 octobre »).

| Email | When | Subject starts | What it says |
| --- | --- | --- | --- |
| Confirmed | The account books; or staff book for an account that is not their own | « Réservation confirmée » | « Votre réservation est enregistrée. » (by staff: « L'équipe du restaurant a enregistré une réservation à votre nom. »), then restaurant, day, seats by tier, « À régler sur place », until when it can change and the link |
| Changed by staff | Staff change the booking of another account | « Réservation modifiée » | « L'équipe du restaurant a modifié votre réservation. La voici : », the booking as it now stands, until when and the link |
| Cancelled by staff | Staff cancel the booking of another account | « Réservation annulée » | the day and restaurant, « Vous n'avez rien à régler. », to ask the restaurant if it is a mistake, the link |
| Service cancelled | Staff cancel a service: every account with an active booking on it | « Service annulé » | the day and restaurant are cancelled with the booking, « Vous n'avez rien à régler. », the link |
| Reminder | The day before the service, at 17:00 in Paris, once per booking | « Rappel pour demain » | « Vous avez réservé pour demain. », the booking, until when it can change and the link |

« Until when » reads « Vous pouvez la modifier ou l'annuler jusqu'au lundi 5 octobre à 10 h 00, sur la page du
service : » before the cutoff, and after it « Les réservations en ligne de ce service sont closes. Pour un
changement, adressez-vous au restaurant. » No email when the account changes or cancels its own booking.

Phase 6, `items` mode: only if everything above is done. Its UX pass cannot ask Quentin either: decide from
design § 3 points 3 to 6 as they stand, and list the choices.

Phase 6, `items` mode. The UX pass is done here, from design § 3 points 3 to 6 as they stand (no dine-in or
takeaway choice, no voucher dish, no limit beyond each item's stock, options carried by the item with no effect on
price, no options in `menu` mode) and from the walk of 26 November at 03:49 (`ux-walk/`, the app as it stood):

- Tasks. A diner, on a phone, a few times a week: sees which takeaway days are open, what each sells at what
  price and what is left, orders before the cutoff, changes or cancels. Staff, on a phone or the kitchen's
  computer, once per takeaway day: open the day, enter the items with their stock, price and options, see what is
  ordered per item, and move an item, change its stock or close it. Each needs to see the items, their price and
  « N restants » before deciding, and the cutoff.
- The agenda. A takeaway day is the same card as a menu day: day, restaurant, theme, then the items, one per line,
  « Lasagnes · 4,50 € » with « 3 restants » or « Épuisé » at the end of the line, stressed when few remain. No tier
  prices (an item costs the same for everyone) and no « N places restantes ». The cutoff reads « Commande jusqu'au
  … ». The footer says « À emporter » and the action is « Commander », a link to `/:restaurant/:date/book`; booked,
  « Voir ma commande » to the service page; every item sold out, « Épuisé » and no action. Until the order page
  exists the card has no action, and its date leads to the service page.
- No one-tap booking: an order needs a choice of items. « Commander » on the card and on the service page leads to
  the order page; a visitor gets « Se connecter pour commander », which returns to the service page.
- The order page (`/:restaurant/:date/book`, built after the backend): one block per item with its name, price,
  « N restants » and a quantity stepper capped by what is left; once its quantity is above zero, the item's option
  groups open under it, as radios for a group of one choice (« Garniture, 1 au choix ») and checkboxes otherwise.
  The choices apply to every portion of the line; another set of choices for the same item is another line (the
  server accepts several lines of one item and checks the stock of their sum). A remark, then a button that states
  the amount (« Commander · 9,00 € »). The same page edits the order.
- The booked state of the service page: « Vous avez commandé », one line per order line (« 2 × Lasagnes », the
  choices under it), the remark, « À régler sur place » with the total, until when it can change, « Modifier la
  commande » (to the order page) and the cancel button of `menu` mode.
- Staff. « Ouvrir un jour » shows a mode choice, « Menu sur place » or « Plats à emporter », only for a restaurant
  that may open in `items` mode; a takeaway day takes a theme, a note and a cutoff, and opens without items. The
  staff page of a takeaway day lists the items with « 4 / 10 commandés », their price, buttons to move each up or
  down and a « Modifier » link, then « Ajouter un plat ». An item is a page of its own (name, price, stock, option
  groups); an option group is a label, its choices, and one of three rules: « Obligatoire » (1 and 1),
  « Facultatif » (0 and 1), « Plusieurs » (0 and the number of choices). The server takes any
  `min` and `max`.

Not tonight: the import (no export of the Sheets data yet), phase 10, the `v2` bookmark.

### Report

Before stopping, write « Report of the night » here, under this heading, and commit it: what is live on the
hosted site and what to try there, each step done with its commit, each step skipped or failed and why, and the
choices made without Quentin.

#### Report of the night

State at 06:20 on 26 November, at the end of the run. Everything below is deployed on
https://reservations-restaurants.sandhose.workers.dev. `v2` has not moved and nothing was pushed.

Done, in order (one commit each):

| Commit | Step |
| --- | --- |
| `729f5627` | Sign-up and password reset return to the page that asked; « Connexion requise » replaced by a redirect |
| `7c749afb` | `/me`: profile and past bookings only |
| `a86ce5da` | Home: an error line with a retry when the bookings fail to load |
| `a5f2ec4a` | Stories for `AgendaCard`, `UpcomingBookings`, `MenuBooking` |
| `a8f90f51` | Forms: errors on blur, `autocomplete`, `enterkeyhint` |
| `8c7022cb` | Links preload their route on intent (asked by Quentin during the run, not a plan box) |
| `2808f6da` | `pnpm test:e2e` from an empty `.convex` folder |
| `34296640` | The two E2E checks of phase 4b, `pnpm ux:walk` |
| `35a23d81` | `/staff` on the next service, the strip of days, `/staff/open` |
| `df23a44b` | Edit a service; open a day from an empty date |
| `6d472f5e` | Bookings by hand; change and cancel anyone's booking |
| `f9aa8b88` | Cancel a service |
| `679fe064` | Print: dining room and kitchen sheets, PDF test |
| `e93bd999` | `/staff/users` |
| `22801f8f` | `/staff/restaurants` |
| `9b9e42bc` | Emails: confirmed, changed or cancelled by staff, service cancelled |
| `08711c86` | Reminder the evening before at 17:00 in Paris |
| `883b41d3` | UX pass of phase 6, decided without Quentin |
| `d42e49e8` | Staff open a takeaway day and manage its items and their options |
| `6862a13d` | Agenda and service page show a takeaway day with the portions left |
| `9bb42ab1` | Order mutations, stock per item read in the same transaction |
| `31997dab` | Order page with options; the order on the page of the day; change and cancel |
| `5b874c0c` | Staff: orders of a takeaway day, by-hand entry, pick-up and kitchen sheets |

Phases 4b, 5, 6 and 7 are complete. Phase 8 has its emails and its reminder. No step failed.

Skipped, as planned: « New day opened », the installable site and web push (packages not approved); the
import; phase 10.

What to try on the hosted site:

- Signed out, on a phone: open a service, « Se connecter pour réserver », create an account, open the emailed
  link: it lands on the service. Six screens.
- As staff: « Équipe » opens on the next service. Open a day, add a booking by hand for a typed name and for an
  account, change one, cancel one, print, cancel the service.
- As admin: « Comptes » (search, change a role; the last admin is refused) and « Restaurants ».
- Emails: book a seat (« Réservation confirmée »); have staff change or cancel it; cancel a service.
- Takeaway: as staff, « Ouvrir un jour » → Aristide → « Plats à emporter », add items with an option. As a
  user, « Commander » on that day: two lines of one item with different choices, change the order, cancel it.
  As staff, the tallies per choice, « Ajouter une commande », print.

To know before trusting it:

- The hosted deployment sends real emails. From this deploy on, every booking there emails its account, and each
  day at 17:00 in Paris the accounts booked for the next day get a reminder.
- Each step passed `pnpm check`. E2E runs failed several times during the night, each time on « Trop de
  tentatives », the sign-up limit of Convex Auth (20 emails, then one every 3 minutes): a full run sends 7. The
  last run of each step passed, some after a wait, with three exceptions: `6862a13d` and `31997dab` were
  committed before a full run had passed and were covered by the full run of the commit after them, and the
  last full run of `5b874c0c` passed 12 of 13, the password reset test failing on the limit. Two full runs in
  a row need about 20 minutes between them. `pnpm check` was run again on the last commit: 1310 tests pass.
- Phase 6 was decided from design § 3 points 3 to 6 as they stand, without Florian: its choices are the longest
  part of the list below, and the first thing to reread. Only Aristide opens a takeaway day, by a rule on its
  slug in `convex/restaurants.ts`.
- Seen and left: on the page of a takeaway day one has ordered, the cutoff line shows twice; on the order
  page the day shows in the back link and under the title.
- Not tested: CI (nothing was pushed), print on Safari for iPad, emails through Resend on the cloud deployment
  (checked in `devOutbox` and in backend tests only).
- The staff forms show times as « 10:00 AM » in the screenshots: a native time field in a browser set to English.
- Commits from `e93bd999` on carry « Co-Authored-By: Claude Opus 5.5 », the model of the subagent that wrote them.

#### Choices made without Quentin

- Sign-up without a page to come back to still lands on `/me`; a password reset without one on the home page.
- « Se déconnecter » on `/me` leads to the home page, not to the sign-in page the guard would send to.
- `/me` keeps its « Mes réservations » section first: one line and a « Voir mes réservations à venir » button
  to the home page, then « Passées et annulées ». Cancelled bookings of days to come count as history there.
- Errors on blur come from TanStack Form's state, not `:user-invalid`: the validator already owns validity, and
  the CSS pseudo-class would need native constraints the kit refuses. A press on a submit button keeps the focus
  in the field, so an error appearing on blur cannot push the button from under the pointer.
- `enterkeyhint`: « next » on an address followed by a password (Enter there lands on the empty password), « go »
  on sign-in and sign-up, « send » on a password reset request and on the remark of a booking, « done » elsewhere.
  The class field keeps the browser's own suggestions; staff free texts get `autocomplete="off"`.
- A backend without `SITE_URL` now takes its push: `convex/auth.ts` hands Convex Auth links on
  `https://site-url-unset.invalid` (absolute, on a host that cannot exist), and `email.deliver` still refuses every
  email while the variable is unset, so sign-up and password reset are refused there. The cloud deployment no
  longer fails its push when the variable is missing; it refuses sign-ups instead. Reversible by putting back
  `env.SITE_URL ?? ""`, at the price of the fresh-backend problem.
- Counting screens: each change of path in a tab is a screen, a redirect included; a change of search or of what a
  page shows in place is not; the page the emailed link opens counts, the mailbox does not. A first booking
  measures six: home, service, sign-in, sign-up, the emailed link's page, the service again. Exactly at the limit.
- `pnpm ux:walk` serves the built `dist/` (port 4312, `UX_WALK_PORT`), not the dev server, whose devtools buttons
  would show in the screenshots and the action lists. Its staff account has the `staff` role, so the admin pages
  show « Accès réservé ». Its accounts are on the E2E domain: the E2E purge removes them, the next walk signs up
  again (two sign-ups).
- `/staff` opens on the first service from today that is not cancelled, both restaurants mixed; the strip lists
  every service from today on, cancelled ones marked, the one shown marked as current, the page of a past day
  included. « Ouvrir un jour » is a link of the staff navigation, beside « Prochain service » (the old « Tableau de
  bord »), not a tile of the strip: on a desktop the strip overflowed and hid it.
- `/staff/open` checks no restaurant unless the link names one (`?restaurant=`); its prices show once one is
  checked. A refusal `restaurantNotFound` now goes under that field.
- The staff list of bookings (`services.forStaff`) gives the name and class of each account, not its address:
  nothing on the screen uses it yet. Bookings come by name; the cancelled ones are folded under « N réservations
  annulées ». A booking whose account was removed reads « Compte supprimé ».
- The public page of a service shows staff a « Gérer » button beside « Tous les services », at full touch size.
- Editing a service is a page, `/staff/:restaurant/:date/edit`, reached by « Modifier le service » on the staff
  page of the day. Its day cannot change. Prices can change at opening and until the first active booking, then
  show without fields (design § 2). The seats cannot go below those booked, checked in the form and in
  `services.updateMenu`. A cancelled service cannot be edited. A past one can.
- « Ouvrir un jour » starts with no day and no menu; a link may name both (`?restaurant=&date=`). The restaurants
  have no default capacity: the seats start at those of the restaurant's latest day, past or coming, and stay
  empty for a restaurant that never opened. Choosing a restaurant fills its seats and prices until the staff type
  in them. Prices are fields (« 4,95 »), prefilled from the restaurant's defaults.
- « Reprendre un jour précédent » lists the eight latest days of the chosen restaurant within the year before
  today, folded under one line above the menu; a pick copies the menu, the theme and the note, nothing else.
- Prices above 1 000 € are refused (`invalidPrices`), as a typo guard.
- Adding a booking by hand is a page, `/staff/:restaurant/:date/add`; changing one is
  `/staff/:restaurant/:date/bookings/:id`, reached by « Modifier » on its row. One field, « Nom et prénom »,
  both types the name and looks for accounts (name or address, two characters at least, accents ignored, eight at
  most, only accounts that confirmed their address and have a name); a pick attaches the booking to the account,
  « Saisir un nom à la place » goes back. The search shows staff each account's address, to tell namesakes apart.
- A typed booking carries a name and an optional class, no contact (the import will add one). The same typed name
  may be booked twice on a service; an account keeps one active booking, so a staff booking for an account that
  already booked is refused, the staff member's own included. Staff cannot rename an account's booking nor move
  it to another account: they cancel it and add another. Who typed a booking is not recorded yet.
- The counters of a booking by hand start empty: no tier is assumed. Staff change and cancel the bookings of a
  past service too, as they edit a past service.
- Cancelling one booking is the two-tap button of the row: the first tap turns it into « Confirmer ? » with
  « Annuler la réservation de … ? » under it, for 4 seconds.
- Cancelling a service is a page, `/staff/:restaurant/:date/cancel`, reached by « Annuler le service » beside
  « Modifier le service », for an open service of today or later: a past one is refused (`pastDate`). The page
  counts the active bookings and their seats, says that nothing is deleted and the day cannot be opened again,
  and, until the emails of phase 8, that nobody is told: staff tell the people themselves.
- On `/me`, a booking of a cancelled service reads « Service annulé », even one its person had cancelled before.
- Printing is a page, `/staff/:restaurant/:date/print`, reached by « Imprimer » beside « Ajouter une
  réservation »: it previews the sheets on screen, both or one of them (`?sheet=list` or `kitchen`), and its
  « Imprimer » button calls the browser's print. Printed, the page shows the sheets alone, A4 landscape, each
  starting a page, with the school and the page number in the bottom margin; the PDF is named « {restaurant} —
  {date} ». Every sheet has the frame of v1 (`PrintFrame`): the three-colour bar, the logo and the school, the
  restaurant in its colour with the name of the sheet beside it, the day, a block of informations (theme, menu or
  note, « Ouvert par », seats) and « Imprimé le … » (day and time). Dining room, as v1's list plus a box to tick:
  a grid by name (accounts removed since last) with the class, the seats by tier (a dash for none), the seats,
  the price, the observation marked, and « N° table » and « Chef de rang » left empty on rows tall enough to write
  in; then the total (seats, tiers, euros) and « Nom du responsable » and « Signature ». Kitchen: four large
  numbers (seats, students, staff, externals), then the observations with their name and seats. The in-document
  printing of v1 (`src/ui/print/`) is gone.
- `/staff/users` lists every account whose address is confirmed, all at once (`admin.accounts`), and the page
  searches them by name or address, accents ignored; the search is `?q=` in the URL. No pagination: a few hundred
  rows. The roles read « Usager », « Équipe », « Admin ». « Changer le rôle » opens the three roles under the row,
  one row at a time; a pick writes « X aura le rôle Équipe au lieu du rôle Usager. » and « Confirmer » sends it.
  The last admin is refused in the mutation (`lastAdmin`), and an admin who steps down is told they lose the page.
  An admin may step down while another admin remains. The E2E test adds the account it promotes without a sign-up
  through `testing:addAccount` (test domain only).
- `/staff/restaurants` shows one form per restaurant, one under the other: name (60 characters at most),
  description (300), the three default prices in euros with the bounds of a service's prices (0 to 1 000 €). A
  note under the prices says that they apply to the days opened afterwards. The slug is not shown and does not
  change. No E2E test edits a restaurant: the other E2E tests read the default prices of the shared backend.
- Booking emails go to the account of a booking only. Confirmed: when the account books, and when staff book for
  it (« L'équipe du restaurant a enregistré une réservation à votre nom »). Changed or cancelled by staff: only
  when the staff member is not the account itself. Service cancelled: every account with an active booking then,
  the staff member's own included. Nothing when the account changes or cancels its own booking: it just did,
  and the service page shows it. Each email is composed in the mutation and scheduled (`email.send`), so it leaves
  after the commit; an unset `SITE_URL` or an address outside the allowed domains drops it with a warning in the
  logs, and the booking stands. After the cutoff, the email says that online changes are closed and to ask the
  restaurant. The cancel-service page says that accounts are emailed and names typed by hand are not.
- The reminder leaves at 17:00 in Paris the day before (`REMINDER_HOUR` in `convex/reminders.ts`), for each
  active booking of an account on an open service of tomorrow. Two daily crons, at 15:00 and 16:00 UTC; only the
  one that falls on 17:00 in Paris acts. A service is marked `remindedAt` (optional field) once reminded, so a
  late or repeated run sends nothing twice. A run that is missed is not caught up, and nothing older than tomorrow
  is ever reminded. A booking made after 17:00 for tomorrow gets its confirmation and no reminder.
- Phase 6: the decisions of « Phase 6, `items` mode » above (agenda card, « Commander » to a page, the order page,
  the booked state, the staff pages, three presets for an option group's rule).
- Phase 6: the restaurant pédagogique stays in `menu` mode by a rule in code, `ITEMS_RESTAURANTS` in
  `convex/restaurants.ts` (the slugs that may open in `items` mode), not by a field on `restaurants`: the cloud rows
  would need a backfill, and nothing may run at deploy. Reversible by a field once an admin should change it.
- Phase 6: an order line reads its item's name and option labels from the item, as a booking reads its person
  from the account; only the unit price is copied. An item or an option choice that an active order holds cannot be
  removed; a cancelled order whose item was removed since reads « Plat retiré ».
- Phase 6: a takeaway day opens without items; the stock of an item cannot go below the portions ordered; an
  item's price can change at any time, since each line copied its own.
- Phase 6: `seed:itemsDemo` opens the takeaway day on the first day of Aristide without a service from four days
  on; it was not run on the cloud deployment.
- Phase 6: a line holds 1 to 20 portions, an order at most 20 lines (typo guards); several lines may hold the same
  item with different choices. Changing an order keeps the price of an item it already held, and prices an item
  added at its price of now.
- Phase 6, order page: titled « Commander » (« Modifier ma commande » when the account has an order), the restaurant
  above and the day under the title; a sent order returns to the page of the day with a toast. A visitor who opens
  it is sent to sign in and back to it; « Se connecter pour commander » on the page of the day returns there. A
  profile without a name gets the step of `menu` mode, which asks the tier too when it is missing
  (`users.updateProfile` takes both).
- Phase 6, order form: a group « Facultatif » (0 and 1) is radios with « Aucun » first. Two lines of one item with
  the same choices are sent as one; lines are sent in the order of the items. « Ajouter avec d'autres choix » shows
  under an item with options once its last line has a portion and some are left. An order of nothing says
  « Choisissez au moins un plat. » without calling the backend.
- Phase 6: a card of the agenda whose items are all sold out reads « Épuisé » in place of « Commander »; a day
  without items yet has no action.
- Phase 6, staff: the page of a takeaway day keeps its items first (« 8 / 12 commandés », and once something is
  ordered each option reads its tallies, « Garniture : 5 Frites et 3 Salade verte »), then « Commandes » by name
  (lines with their choices, remark, amount, « Modifier » and the two-tap « Annuler »), with « Ajouter une
  commande » and « Imprimer », then the day itself. The pages to add and change a booking take an order on a
  takeaway day (titles « Ajouter une commande », « Modifier une commande »), with the person picker of `menu` mode
  and the order lines of the diner's form; its wording (« Réserver pour le compte de … ») is kept.
- Phase 6, print: « Retrait » lists the active orders by name (« Par client »), each with a box to tick, its
  class, its lines and choices, its remark, its portions and the amount to pay; under it, side by side and never
  split across two pages, « Récapitulatif par plat » (unit price, portions ordered out of the stock, amount) and
  the total of the day with the signature. « Cuisine » shows per item the portions ordered (large) out of the
  stock and the tallies of each choice, then the remarks.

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
- [x] Field components in `src/ui/form/` take `autocomplete`, `inputmode` and `enterkeyhint`; errors show on blur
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
- [x] Sign-in and sign-up return to the service they came from, through the emailed link too; the « Connexion
      requise » page goes away where a redirect can replace it
- [x] `/me`: profile and past bookings; upcoming ones live on the home page
- [x] E2E: a first booking from a signed-out visit ends on the booked service page in at most six screens; on a
      390 × 844 screen the first bookable service of the home page is visible without scrolling
- [x] `scripts/ux-walk.ts`: walks every screen as a visitor, a user and staff against the local backend and saves
      a screenshot and the list of actions of each, at phone and desktop width

**Checkpoint 4b.** Quentin books a first seat from a signed-out phone and counts the screens. Then Florian and,
if possible, two or three students try it.

## Phase 5: staff area

- [x] UX pass (see « UX pass » below): what the morning screen shows first, adding a booking by hand in the dining room, the two
      print sheets (test on Safari for iPad). Its record is « Phase 5, staff area » of the unattended run
- [x] `/staff` opens on the next service, with the other upcoming days as a strip; `/staff/open` takes the
      restaurant as a field; `/staff/:restaurant` removed; public service pages link staff to the staff page
- [x] Service screen: totals per tier, bookings list with observations, edit the service, change the cutoff
- [x] Add a booking by hand (free text or an account), edit and cancel any booking, after the cutoff too
- [x] Cancel a service with confirmation and count of affected bookings
- [x] Print layout for `menu` mode; PDF test (v1: `src/features/print/`, `src/domain/print.ts`, `e2e/print-pdf.spec.ts`)

- [x] Print sheets on par with version 1: the frame, the dining room's grid, the amounts, the signature, one sheet
      alone, the name of the PDF (27 November 2026; what they print is under « Decisions » of the unattended run).
      Left out:
  - No contact column: a booking holds none. No sort by class on the takeaway day: orders are handed out by name.
  - No summary of tomorrow (v1: a panel « Résumé pour demain » and a printed version for each restaurant). The
    print page of tomorrow's day prints the same lists.
  - Never tried on Safari for iPad. A browser that ignores named pages prints on the paper its dialog says:
    landscape has to be chosen there, and the foot with the page numbers is missing.
  - Still Florian's to say: which columns the dining room really fills in by hand, and whether the kitchen wants
    its own sheet or the one list of v1.

**Checkpoint 5.** Quentin runs a full day as staff. Second moment to show Florian.

## Phase 5b: drafts, followed days, planning

From the UX review of the staff area on 26 November 2026 (Quentin's picks are in design § 2, § 7 and § 9).

- [x] Drafts, backend: `draft` status; `services.createDraft` (restaurant, date, mode) replaces `openMenu` and
      `openItems`; `publish`, `unpublish` (no booking row, cancelled ones included), `discardDraft` (deletes the draft and its items);
      public queries leave drafts out, booking and order mutations refuse them, staff ones included; the reminder
      and the seed follow. A test per rule
- [x] Drafts, screens: `/staff/open` asks restaurant, date and mode and leads to the day's page; the edit pages
      accept an empty menu on a draft; the day page of a draft carries the banner, « Publier » with what is
      missing, « Supprimer le brouillon »; a published day without active booking offers « Repasser en
      brouillon »; drafts are marked in the strip. `pnpm ux:walk` and the E2E flows follow
- [x] Followed days, backend: `openedBy` and `followers` on `services` (optional: the cloud rows have neither);
      `services.follow`, `unfollow` (oneself or a colleague), `staffAccounts`; `forStaff` and a staff list of days return the opener's name,
      the followers and whether the caller follows; none of it in a public answer
- [x] Followed days, screens: « Ouvert par … » and the followers on the day page, with « Suivre » and a picker of
      staff accounts; followed days marked; « Mes jours » and restaurant filters in the URL; `/staff` opens on the
      next followed day when there is one
- [x] How staff browse days: the planning in two views, « Liste » (whole weeks) and « Mois » (a month grid
      beside the week of the picked date), kept in `view` across the staff area; the strip of a day page bounded to
      the four weeks around it, opened on it, with a link back to the planning; both restaurants of a date under
      one date everywhere, in the order of the restaurants
- [x] Navigation of the staff area as planning → day → action: `/staff` is the planning, with the next service
      pinned and « Nouveau jour » on its title line; filters on the planning only; tabs for admins only; a link back
      up on every page under a day
- [x] Planning opens on today, and a slimmer strip (Quentin's review list, details decided without him): past
      dates of this week folded, an empty week as one row, « + restaurant » on a date, the picked date first in
      the month on a phone, the pinned card's rule, the strip's way back as a line on a phone, sub-pages without
      the kicker that repeated their day
- [x] The day page says whether online booking is open, under its title; « Ajouter une réservation » and
      « Imprimer » on the title line of the list; « Annuler le service » apart at the bottom
- [x] An order count on a published takeaway day, in the planning rows, the pinned card and the strip
      (`services.staffList` counts the active orders)
- [x] Copy the items of an earlier takeaway day: `items.copyFrom`, `items.copySources`, the page
      `/staff/:restaurant/:date/items/copy` beside « Ajouter un plat »
- [x] Create several drafts at once: `services.createDrafts` (all or nothing, the refused dates named) replaces
      `createDraft`; « Nouveau jour » picks its days in a month calendar
- [ ] Left from the review, not scheduled: the toast covers the buttons on a phone; an undo for discard and cancel

**Checkpoint 5b.** Quentin prepares a takeaway day as a draft, publishes it, and finds his days.

## Phase 6: `items` mode

- [x] UX pass (see « UX pass » below): a takeaway day in the agenda beside menu days, the order form with options on a phone, what
      replaces one-tap booking. Its record is « Phase 6, `items` mode » of the unattended run
- [x] Staff: open a day in `items` mode; manage items (name, price, stock, order) and their option groups
- [x] Service page for items with remaining stock (v1: `src/features/r2/`, `src/domain/dishes.ts`)
- [x] Booking mutation for lines and selections: stock per item in the same transaction, unit price copied; tests
- [x] Booking page for items with options; edit, cancel
- [x] Staff bookings list, by-hand entry and print layout for `items` mode (per item totals for the kitchen)

**Checkpoint 6.** Quentin orders several items with options and prints the list.

## Phase 7: admin

- [x] `/staff/users`: list, search, change role; last admin protected
- [x] `/staff/restaurants`: name, description, default prices

**Checkpoint 7.** Folded into checkpoint 8 unless something looks off.

## Phase 8: notifications

- [x] UX pass (see « UX pass » below): when to ask for the permission, explaining installation on an iPhone, what each message says
      and where it lands, where the settings live. Done for the emails (« Phase 8 » of the unattended run); the
      permission prompt, installation and settings come with push
- [x] Emails: booking confirmed, booking changed or cancelled by staff, service cancelled
- [x] Reminder before the service (scheduled function)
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
- [ ] A staff-only view of how the site is used, from the data alone (PostHog measures visits, not this): bookings typed by staff,
      cancellations, how long before the cutoff people book, accounts that never booked
- [ ] README rewritten for v2; this folder trimmed to what is still true
- [ ] CI deploys the Convex backend and the site together from `main`
- [ ] Switch procedure and rollback written; rehearsal on a copy

**Checkpoint 10.** Quentin does the switch during a school break: production import, `v2` becomes `main`.

## Phase 11: AI agents (MCP)

Asked by Quentin on 28 November 2026, built beside the phases above (design § 11).

- [x] Spike: `@convex-dev/mcp` with Convex Auth version 2, an API key and the OAuth flow
- [x] Tools by scope, each on the handler its screen uses; role checked on every call; tests of scope × role,
      demotion, another account's bookings, capacity
- [x] `/connect`: the consent page; « Agents connectés » in `/me`
- [x] End-to-end flow in Playwright: a client registers, the person allows it on `/connect`, a tool answers,
      `/me` disconnects it
- [x] Observability: each call of a tool in PostHog's MCP Analytics, failures as errors, agent bookings marked
- [x] In PostHog, on the development site: the tool calls show in MCP Analytics, a booking shows in its recording
- [ ] The whole flow from a real client (Claude, or the MCP Inspector) against the development site
- [ ] Security audit of the component's own skill (`skills/convex-mcp-security`), with two accounts

**Checkpoint 11.** Quentin connects Claude to the development site with his account, books and cancels through
it, and disconnects it from `/me`.

## Log

Newest first. Date, what, why.

- 2026-11-30, later: checked on the development site, through the connector of claude.ai and PostHog's own MCP: a
  booking made by an agent, its tool calls (one refused with `full`) and the session they share show in MCP
  Analytics; an order placed on the site carries the session of its recording. The flaky test was the first test of
  `auth.test.ts` paying for the load of `convex/` and of the password hashing beside the browser projects (4.9 s
  measured, 5 s allowed): the backend project now allows 15 s. Traps: a tab left open across a deploy that adds a
  required argument is refused until it reloads; a development backend sends the browser the whole message of an
  error, arguments quoted, so `reportError` keeps the first line of an error of Convex only; PostHog shows an
  event a few minutes after it is sent, and not in order.

- 2026-11-30: telemetry ties the backend to the browser, and measures agents. Asked by Quentin: the eight
  mutations that record an event take a required `session` (`telemetrySession`), the browser's PostHog session or
  `null`; from the site, `null` records nothing, so the refusal on `/privacy` covers the backend too (an ad blocker
  counts as one). `ctx.via` (`site` or `agent`) comes from the builders. MCP Analytics is fed by hand from `served`
  (design § 11). Traps: the tool handler gets no request, so no protocol session and no client version; the
  message of a failed validation quotes the arguments, so an error goes to PostHog with its frames and without its
  message; `convex/auth.test.ts` « emails a French message… » timed out once at 5 s under the load of the whole
  `pnpm check`, and passed alone and on a second run (see the next entry).

- 2026-11-28: MCP endpoint for AI agents (design § 11, phase 11), on `@convex-dev/mcp` pinned at `0.1.0-alpha.7`:
  npm's `latest` tag is still `alpha.0`, which lacks scopes linting and `deviceFlow`. Traps: the component types
  the context of `getUserId` as `{ auth }` while Convex Auth version 2 needs `runQuery` (a type guard in
  `convex/mcp.ts`); its lint reads `admin:read` as a write scope by its name (pinned in `mcp.test.ts`, runtime
  warning off); it cannot tie a scope to a role, so an account may hold a scope its role does not allow, which
  grants nothing; an id of the wrong shape reaches the agent as « failed, try again later ». A tool result must be
  an object to carry `structuredContent`: lists are wrapped (`{ days }`).

- 2026-11-27, evening: print sheets rebuilt on the frame of v1, A4 landscape. Traps: Chromium centres and
  shrinks a block that starts a page when its parent has `justify-items: center`, even as `display: block`
  (the preview is centred with margins instead); a break value on the first row of a grid passes to the grid;
  `pnpm ux:walk` stopped on the order form before reaching the print pages, not looked into.
- 2026-11-27, afternoon: Quentin compared the diner variants and chose; built on the main line with no switch
  (`design.md` § 9, « After Quentin compared the variants »). `/:restaurant/:date/book` is now a redirect;
  `OrderLines` moved to `features/staff`, its only user. `Panel` clips with `overflow: clip` so that a sticky bar
  inside it sticks. Traps: `pkill -f` with a pattern that also matches the shell running it kills that shell;
  `E2E_NO_PURGE=1` leaves accounts named like the staff spec's (« Dominique Lambert ») and that spec then finds
  three: run it with the purge when nothing else uses the backend. A subagent that leaves `serve-pages.ts`
  running in the background does not hand back.
- 2026-11-27: UX review of the diner side, unattended (`notes-diner-ux-review.md`: findings, what changed, what
  waits for Quentin; decisions in `design.md` § 9, « The diner side »). Variants not merged, on `ux/diner-agenda`
  (`?agenda=`), `ux/diner-order` (`?order=`) and `ux/diner-booked` (`?booked=`). Traps: a toast fixed in the top
  bar covers the page once it scrolls, so focus moved inside the booking block uses `preventScroll`; a test that
  passed alone failed under the load of the whole suite for that reason. Convex Auth answers `EMAIL_NOT_FOUND` to a
  reset for an unknown address on purpose and has no option for it: the page maps it to the « sent » state
  (`recoveryRefusal`). `testing:openDay` takes `closesAt` and `soldOut` for the walk. `pnpm deploy:cloudflare`
  leaves `dist/` built against the cloud backend: `pnpm build` again before `pnpm ux:walk` or `pnpm test:e2e`.
  Sign-in allows five tries per account, refilled one a minute; the walk waits and retries. The local backend holds
  dozens of far-century days and bookings from walks and E2E runs: they lengthen the agenda and « Vos réservations »
  of the test account, purge before judging a screenshot of the home page.
- 2026-11-27: « touch targets and scrolling feel weird on mobile », about the strip of days. Measured at 390 × 844
  with touch emulation (raw `Input.dispatchTouchEvent`; `Input.synthesizeScrollGesture` does nothing in headless
  Chromium), not guessed. Wrong: proximity snapping moved the list on its own after a drag or a programmatic scroll
  (75 px back to the previous card); `revealSideways` used `scrollIntoView({ block: "nearest" })`, which scrolled the
  page by 40 px when the strip was partly above the screen; every navigation slid the page up for 200 ms (the router
  reset scroll under `html { scroll-behavior: smooth }`); a one-restaurant card beside a stacked pair was 160 px tall
  but its link only 90 (43 % of the card did nothing on a tap), with a 4 px dead line between the two stacked links;
  « ‹ Planning » was 40 px tall on a phone. Not wrong: the list never scrolled vertically (`scrollHeight` equals
  `clientHeight`), a vertical drag on it scrolled the page, a drag starting on a card never opened it, and the page
  never scrolled sideways. Now the list is `overflow: scroll hidden`, without snapping, `overscroll-behavior-x:
  contain` (a swipe at its ends does not go back a page in Chrome on Android); `revealSideways` sets the list's
  `scrollLeft` only, and only when the day is not already whole in view, so the card just tapped stays under the
  finger; the router resets scroll with `scrollRestorationBehavior: "instant"`; links fill their card. Beware: the
  router's scroll restoration also carries an element's scroll position from the previous page (by a CSS path), and
  applies it after render. `src/test/touch.ts` (`badTapAreas`, `pageOverflowX`) samples `elementFromPoint` as a tap
  does: every target at least 44 × 44 px, none of its box reachable by a neighbour, no sideways page scroll. The strip
  is held to it; the rest of the staff area and the diner side are not yet (header links, fields and month buttons
  are 40 px, « + {restaurant} » 24 px, the dates of `MultiDateCalendar` 40 px, the « Aujourd'hui » link 22 px).

- 2026-11-27: the strip of days broke beside a classic (non-overlay) scrollbar, which `pnpm ux:walk` and the
  Vitest browser tests never show: Playwright launches Chromium with `--hide-scrollbars`. To see one, launch with
  `ignoreDefaultArgs: ["--hide-scrollbars"]` (Chromium on Linux then draws classic scrollbars; add
  `--enable-features=OverlayScrollbar` for overlay ones). The strip now keeps its cards whole whatever squeezes them
  (`overflow: clip`, not `hidden`, on a card; the list no longer stretched by its row), always reserves a thin
  scrollbar in the page colours, and fades its days out at both edges with a mask that leaves the scrollbar out. The
  cards cut at the bottom on Quentin's Chrome were not reproduced here; the change removes the squeeze they need.

- 2026-11-27: a draft's thick bar (list entry, strip card, month chip and bar, legend) is a `repeating-linear-gradient`
  of `--draft-dash` / `--draft-dash-period` (`tokens.css`), not `border-style: dashed`: on a list entry and a wide
  chip it sits in the background under a transparent left border so the rounded corner clips it. A past entry
  fades its bar through `--bar`, so a rule that resets `background` on `.entry` would erase a draft's dashes.

- 2026-11-27: several drafts at once (details mine, cheap to reverse, in design § 2 and § 9).
  `services.createDrafts({ restaurant, dates, mode })` replaces `createDraft`; backend tests create one draft with
  `createDraft` of `convex/test.setup.ts`. A refused date is `{ code: "datesRefused", dates: [{ date, reason }] }`
  (`invalidDate`, `pastDate`, `duplicate`, `alreadyOpen`), so `alreadyOpen` is no longer a code of its own; `noDate`
  and `tooManyDates` (over `DRAFTS_MAX`, 60) are. « Nouveau jour » holds `dates: IsoDate[]` and draws them with
  `MultiDateField` (`src/ui/form/`) over `MultiDateCalendar` (`src/ui/calendar/`): toggle buttons with
  `aria-pressed`, one Tab stop and the keys of `keyTargetIso`, past and taken days `aria-disabled`. The taken days
  come from `staffDaysQuery(today)`, which the route already loaded and which holds every coming day, rather than
  one read per month shown. A `?date=` the restaurant already has, or a past one, is not chosen. Several drafts land
  on the planning with `search: planning.search` alone: spreading the previous search would carry `restaurant` and
  `date` of `/staff/open` there. `isWeekend` moved to `domain/dates.ts`.

- 2026-11-27: copy the dishes of an earlier takeaway day (details mine, cheap to reverse, in design § 2 and § 9).
  `items.copyFrom({ serviceId, fromServiceId })` appends copies of every item, options kept as they are, since
  their ids only need to be unique within an item; it refuses with `sourceNotFound`, `sourceWrongMode`,
  `sourceOtherRestaurant` and `sourceEmpty` (also for the day itself), and wherever `items.add` refuses.
  `items.copySources({ restaurant, date })` lists the takeaway days *before* that date (drafts and cancelled ones
  included) rather than those up to today: it reads no clock, and a term prepared ahead can copy from the day
  before even when both are to come. `mockMutations` (`src/test/mutations.ts`) can now answer a value.

- 2026-11-27: order count on takeaway days, from Quentin's « do all this » (details mine, cheap to reverse, in
  design § 9). `services.staffList` gives a takeaway day `detail.orders`, the number of its active bookings, read
  in the query like the seats; the public `list` and `get` keep their own detail without it. Fixtures add it
  through `staffDay(service, { orders })`. The accessible name of a day link (`dayLinkName`) and of a month cell
  now say the count too. A draft still shows its dishes (« aucun plat »).

- 2026-11-27: the day page says whether online booking is open. The day route's loader returns `now` beside
  `today` (as the public service page does); `StaffDayScreen`, `StaffDay` and `ItemsStaffDay` take it, and
  `BookingStatus` compares it with `closesAt`, so the line does not flip at the cutoff while the page stays open.
  `CancelZone` holds the only « Annuler le service » (message `staff.service.cancel` now lives there). The local
  `Section` of both day components takes `tools` for its title line. « Supprimer le brouillon » was left beside
  « Publier »: the draft panel is not the row of routine buttons the review meant.

- 2026-11-27: planning opens on today, and a slimmer strip, from Quentin's review list (« do all this »); the
  details are mine, recorded in design § 9 as cheap to reverse. `browse.ts` gained `foldPastDates`,
  `emptyWeekCreateDate`, `restaurantsToAdd` and `PlannedWeek.empty`; `planningTarget` now sets `from` for a past
  date of this week too, since the list without `from` folds it (the e2e expects `?from=` for every past day).
  `nextService` is `pinnedDays` (the soonest date's published days in restaurant order, plus a later followed
  day), rendered by `PinnedDays.tsx` (was `NextServiceCard.tsx`); the pinned links are named « Prochain
  service : … » and « Votre prochain jour suivi : … » so that they never collide with the same day's row
  below. `PlannedDateRow` takes `filters` instead of `at`. In the month, the legend moved after the week in the
  DOM (grid areas place it under the grid on a wide screen) and the picked row moves first on a phone with CSS
  `order`: the reading order there differs from the visual one for that row. `dayKicker` is gone.

- 2026-11-27: navigation of the staff area, after Quentin found it confusing (design § 9 has the rules and whose
  they are). `/staff` is the planning: `/staff/planning`, `StaffHome`, `NoUpcomingService`, `StaffDays` and the
  « Prochain service · … » kickers are gone, and `StaffDay`/`ItemsStaffDay` lost their `kicker` prop. `from`, `to`
  and `on` are search params of the index route `/staff/`; `days`, `at` and `view` stay on the layout and stay
  retained, though only the planning reads `days` and `at`. The pinned card reads `staffDaysQuery(today)` (loaded
  by the index loader beside the range of the view) through `nextService` (was `landingDay`, now without
  filters). `stripDates` takes no filters. `StaffNav` renders for admins only; « Planning » sets `aria-current`
  itself, from `useMatchRoute`, since TanStack's active state cannot say « everything but users and restaurants ».
  `DraftPanel` takes `today` and reads `view` with `useSearch({ strict: false })` so that its stories, outside
  `/staff`, still render. Back links: `DayBackLink` and `PlanningBackLink` (`StaffBackLink.tsx`), in `Page`'s
  `back` slot; on the print page inside the `data-screen-only` toolbar.

- 2026-11-27: how staff browse days, built from the variants of `ux/staff-days` (left as it was). `view` is `list`
  (absent) or `month`, on the `/staff` layout with the filters; `from`, `to` and `on` belong to `/staff/planning`
  alone and are not retained, so the « Planning » of the navigation opens on today. `browse.ts` holds the ranges
  (`weeksRange`, `monthRange`, `stripRange`), where the planning opens for a date (`planningTarget`) and the grouping
  by date (`plannedDates`, `plannedWeeks`, `stripDates`), every one ordered by the restaurants list. Gone: `DayNav`,
  `ViewSwitcher`, the « Jours passés » card and `neighbours`. The strip is a `<nav>` named « Jours proches » (it was
  « Jours à venir »); a date is one card whose date lies over its links (CSS subgrid), and `revealSideways`
  (`src/ui/reveal.ts`, a ref callback, no effect) opens it on the date shown with `scrollIntoView`, so its scroll
  snapping does not pull it back. `seed:term` (from that bookmark) fills a local or development backend with a term. A cell of the month is a `<Link>` that
  sets `on`; TanStack marks the picked one `aria-current="page"`, so the cell of today sets `on` to `undefined`.
  Links to a day, in the strip and the planning, share one accessible name (`dayLinkName`, `staff-messages.ts`).
  Route tests fill the staff list with `fillStaffDays` (`src/test/session.ts`): one cache key per range read.

- 2026-11-26: how staff browse days waits for Quentin's pick. Three working variants behind `?view=` (`strip`,
  `weeks`, `month`) are one commit on the bookmark `ux/staff-days`, beside the main stack: material to read, not
  to merge. `seed:term` on that bookmark fills a local backend with a term of days. The comparison, with
  screenshots, is a private page: https://claude.ai/artifact/EGGnpJRbD2HTnd4Gfu4Syu. Recommended there: the list
  by week on `/staff/planning`. The hosted site has drafts and followed days, not the variants.

- 2026-11-26: followed days, screens. The filters are search params of the `/staff` layout (`days=mine`, `at=<slug>`,
  valibot with `v.fallback`), kept on every link inside the staff area by `retainSearchParams`; a link that must drop
  them sets them to `undefined`. The rule of the day `/staff` opens on is `landingDay` (`next-service.ts`,
  replacing `nextService`); `knownFilters` drops an unknown restaurant. `StaffDays` (filters + strip + empty
  state) replaces the bare `ServiceStrip` on the day screens; `DayFollowers` is passed to `StaffDay` and
  `ItemsStaffDay` as their `followers` slot, at the end of « Le service ». A colleague without a name yet shows by
  address. `testing:addAccount` returns the existing account for an address already taken, so `pnpm ux:walk`
  can add its colleague on every run. The strip itself is unchanged apart from the « Suivi » label.

- 2026-11-26: followed days, backend. `services.follow` and `services.unfollow` take `{ serviceId, accountId }`
  for oneself or a colleague, on a day of any status, past ones included; no `setFollowers`, the picker adds or
  removes one account at a time. `services.staffAccounts` lists who can be added (staff and admin, confirmed, with
  a name; the address tells namesakes apart). `forStaff` gains `openerName`, `followers` and `following`;
  `staffList` gains `openerName` and `following`. Fixtures of the staff list are built with `staffDay` of
  `src/test/staff-services.ts`, since a public service no longer fits `StaffListDay`.

- 2026-11-26: drafts, screens. `/staff/open` (« Nouveau jour ») only creates the draft; the menu, seats, prices and
  « Reprendre un jour précédent » live on the edit page, which accepts an empty menu and 0 seats on a draft.
  `OpenMenuForm` is gone (`CreateDraftForm`; its CSS module is now `DayForm.module.css`). The strip, `/staff` and the
  form read `services.staffList` (`staffDaysQuery`, loaded by `loadStaffDays` for staff only). « Publier » is
  disabled while `missing` is not empty. « Repasser en brouillon » shows when the day has no booking row at all.

- 2026-11-26: drafts, backend. `openMenu` and `openItems` are gone: a day is `services.createDraft`, filled in with
  `updateMenu` or `items.add`, then `services.publish`. Backend tests open their days with `openMenuDay` and
  `openItemsDay` of `convex/test.setup.ts`; the second marks the day open by hand, since publishing needs an item.
  Any booking or order mutation answers `serviceNotFound` on a draft, for staff too. `unpublish` is refused by any
  booking row, cancelled ones included (design § 2 says why). `forStaff` returns `missing` (what a draft lacks);
  staff list their days with `services.staffList`, drafts included.

- 2026-11-26, night: staff orders. `staffOrders.add` and `staffOrders.update` (staff mutations, same person rules
  as `staffBookings`; the stock applies, the cutoff does not); staff cancel an order with `staffBookings.cancel`.
  The person picker is now `PersonFields` (a field group shared by the booking and order forms). `notForTakeaway`
  and its « Pas encore disponible » are gone. `e2e/staff.spec.ts` runs a takeaway day at its end, with the same
  staff account (no extra sign-up), and checks its PDF. `src/test/mutations.ts` holds the mutation mock of route
  tests.

- 2026-11-26, night: order page `/:restaurant/:date/book` is `$restaurant.$date_.book.tsx`: the trailing `_`
  keeps it off the service page, which has no `<Outlet>` (the generator would nest it there otherwise).
  `orderLineView` now carries `selections` (ids), so the form takes an order back. The order lines are a field
  group (`OrderLines`), for the staff form to reuse; it reads the lines through `group.Subscribe`, since an array
  field only redraws when its length changes. `ChoiceField` (`ui/form`) is a radio or check box group bound to a
  `string[]`. `testing:openDay` takes `mode: "items"` (the demo takeaway day), for `e2e/order.spec.ts` and
  `pnpm ux:walk`.

- 2026-11-26, night: `items` mode, orders. `orders.order` and `orders.update` (user mutations) take lines
  `{ itemId, quantity, selections }`; cancelling an order is `bookings.cancel`, and staff cancel one with
  `staffBookings.cancel`. A refusal of a line is `invalidLines`, `unknownItem`, `invalidSelections` or
  `{ code: "soldOut", itemId, left }` (`OrderError`). `bookings.mine` returns an order's lines with the item's
  name (`null` once removed) and the labels of its choices. Nothing on the site writes an order yet: the order
  page, the booked state of the service page for an order and the staff list of orders come next; until then the
  service page of a day the account ordered on shows the items, not the order.

- 2026-11-26, night: `items` mode, public side. A takeaway day lists its items in the agenda and on its page,
  with « N restants » or « Épuisé »; it offers no action yet: « Commander » comes with the order page, so no link
  leads to a page that does not exist. `seed:demo` adds a takeaway day of Aristide (four days on) on an empty
  backend; a backend seeded before gets one with `pnpm exec convex run seed:itemsDemo` (internal, adds nothing
  when Aristide already has a takeaway day from today on). The hosted deployment has none: staff open one through
  « Ouvrir un jour ».

- 2026-11-26, night: `items` mode, staff side. `detail` of services and bookings is now a union; every reader
  narrows on `mode`. Menu-only code refuses the other mode: mutations with the code `wrongMode`, and
  `seats.ts` throws on an order found where seats are counted (a broken invariant, not a refusal). On the client,
  `isMenuService` and `isMenuStaffService` narrow (TypeScript does not narrow an object on a nested `detail.mode`).
  `restaurants.list` returns `modes`. The staff pages to add or change a booking and to print say « Pas encore
  disponible » on a takeaway day until the step that builds them. `testing:purge` removes the items of the days
  it removes.

- 2026-11-26, night: booking emails are kept in `devOutbox` beside the sign-up emails, for the same addresses.
  `email:lastKept` takes `containing` (text the email must hold): the E2E helpers and `pnpm ux:walk` ask for the
  email that links to `/sign-up/` or `/reset-password/`, not the last one. These emails do not go through Convex
  Auth and do not count against its rate limit. On a deployment with a Resend key, the first 17:00 in Paris after
  a deploy reminds the bookings of the next day by real email.

- 2026-11-26, night: phase 5 built; checkpoint 5 waits for Quentin. The print sheets are tested in Chromium only
  (`e2e/staff.spec.ts`: two A4 portrait pages from `page.pdf()`, the frame of the site hidden in print media);
  Safari on an iPad could not be tested here, and it ignores named pages and margin boxes: the sheets should still
  come out one per page there, without the footer line. Trap: `body > :not(.app-root)` hides the whole app in
  print, since `.app-root` sits inside `#root`.

- 2026-11-26, night: E2E checks of phase 4b. A first booking from a signed-out visit counts six screens
  (`e2e/first-booking.spec.ts`, the rule is in its comment; the path is an annotation of the test), and on a
  390 × 844 phone the first bookable card of the home page shows whole without scrolling, below the large header
  card of a visitor. Both pass with no change to the app. The race of `account.spec.ts` is gone: each test that
  books opens a day of its own through `testing:openDay` (internal, refuses a day before 2900, so only the purge's
  century); `booking.spec.ts` no longer promotes its account to staff to book past a closing time. `pnpm ux:walk`
  (`scripts/ux-walk.ts`) walks 23 screens.

- 2026-11-26, night: `pnpm test:e2e` works from an empty `.convex` folder. Two causes: Convex Auth refused the
  relative links built from an unset `SITE_URL` when `auth.ts` loaded, failing the first push; and the backend
  answers `/version` before `convex dev` has pushed, so the global setup set variables during the push (which
  restarts it) and ran `testing:purge` before it existed. Playwright now starts a bare `convex dev`, and the global
  setup retries `seed:demo` until the functions are there, then sets the variables. Checked in a jj workspace with
  its own backend on ports 3410/3411 (`--local-cloud-port`, `--local-site-port`, hidden flags of `convex dev`):
  the nine E2E tests passed from empty, emailed links then carried the `SITE_URL` set after the push, and with
  `SITE_URL` removed a sign-up was refused with `siteUrlMissing`.

- 2026-11-25, night: links preload their page on intent (hover, focus, touch; `defaultPreload` in `router.tsx`). A
  loader therefore runs for anyone who points at a link, signed in or not, and must not throw, redirect or log
  for a visitor: only queries a visitor may read, guards in the component (`RequireRole`), errors left to the
  component's suspense query. The navigation runs the loader again, so « now » stays that of the click.

- 2026-11-25, night: errors show on blur. Trap 1: a blur that shows an error moves the submit button between the
  press and the release, and the click is lost; `SubmitButton` keeps the focus in the field on a press. Trap 2:
  TanStack Form clears the refusals of the backend on any validation that finds nothing, a blur included, so after
  a submit a blur only marks the field (`leaveField`). Seen once, not fixed: `e2e/account.spec.ts` reads the last
  card of the agenda while `staff.spec.ts` opens a random far-future day in parallel, and the card it clicks can
  be that new one.

- 2026-11-25, night: every story renders inside a router of one route (`src/test/story-router.tsx`, wired in
  `.storybook/preview.tsx`), so a component with a `<Link>` gets a story; its links lead nowhere. The Convex client
  of a story refuses every mutation. Trap: a story must not import `@/test/session` or `@/test/render`, which pull
  in `vitest-browser-react`: the story passes under Vitest and fails to render in Storybook. Fixtures shared with
  stories live in Vitest-free files (`@/test/accounts`, `@/test/services`, `@/test/bookings`).

- 2026-11-25, night: sign-up and password reset return to the page that asked, through the emailed link too: the
  target is kept in `localStorage` (`features/session/return-target.ts`), since the link opens in a new tab. A
  signed-out visitor on `/me` or `/staff…` is sent to `/sign-in?redirect=` with `<Navigate>`; « Connexion requise »
  is gone, « Accès réservé » stays. Trap: while the router leaves a guarded page, React renders it once more with
  the next location, so `RequireRole` redirects only while the location is still its own; without that a sign-out
  ended on `/sign-in?redirect=/` and a route test nested `redirect` forever. Sign-out now lands on the home page.

- 2026-11-25, evening: state before the unattended run. Phase 4b is built up to booking on the service page and
  deployed on the hosted development site; the Cloudflare commit is on the main stack (bookmark
  `draft/cloudflare`). The logo is now an SVG redrawn from a 447 px image (`src/features/shell/logo.svg`,
  `logo-mark.svg`), with free fonts standing in for the commercial ones: the school's brand guide forbids
  redrawing the logo, so Florian should see it before launch. Quentin reviewed the backend (checkpoint 1) and
  has not reviewed the screens; `v2` has not moved. The audit and the two candidate structures behind design § 9
  are private pages: https://claude.ai/artifact/PAdqDzhSuTTKD37r9v6GCn and
  https://claude.ai/artifact/X5QVfsMASxArBQe9SQhp8E.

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

- 2026-11-28: PostHog (design § 8, telemetry), asked by Quentin outside the phases. `posthog-js` 1.455.4 is loaded
  as a chunk of its own after the first render; `@posthog/convex` 2.2.0 is the component of the backend. The
  project settings of PostHog decide what the keys alone do not: session replay, exception autocapture and the
  support widget are switched on there. Source maps are not uploaded: `dist/` serves them, and PostHog reads them
  from the site. `translations/gsw.compiled.d.json.ts` declares the Alsatian catalogue whole, because react-intl
  types a catalogue as complete and the first French message without Alsatian text failed `tsc`.

- 2026-11-27: Alsatian as a second display language (design § 8): footer switch, catalogue in `translations/gsw.json`
  checked by `src/intl/catalogue.test.ts`, day and month names as messages of `intl/dates.ts`. Quentin keeps it, but
  it is not a priority and falling back to French is fine. The translation is machine-written and awaits a native
  reviewer.
