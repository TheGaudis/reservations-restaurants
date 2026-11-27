# Notes: the UX review of the diner side (27 November 2026)

What was found on the diner side (`/`, `/:restaurant/:date`, `/:restaurant/:date/book`, `/me`, sign-in, sign-up,
password reset, the emails), what was changed, and what waits for Quentin. Same method as
`notes-staff-ux-review.md`, which this file does not repeat. Quentin's brief: fix on the main line without waiting,
a free hand on the agenda short of a calendar or a page per restaurant, and variants of the agenda, the order form
and the booked state to compare.

## Findings

From `pnpm ux:walk` on a seeded term, at 390 × 844 and 1280 × 900, walked as a visitor, an account without a
booking and an account with one. Each is a mismatch with a rule of the staff review.

### The agenda (home page)

1. **Ten screens on a phone.** About 8,700 px for thirty services. Every service is a full card: date, restaurant,
   theme, menu, three prices, cutoff, seats left, a button; a takeaway day lists every item with its stock.
2. **The unit of browsing is not the date.** Two restaurants open on one date are two cards that repeat the date.
   On a desktop the two columns read left to right, so the cards of one date can sit on two rows.
3. **Does not open on what one can book.** A service past its cutoff, full or sold out keeps a full card with no
   action; late in the morning, today's closed service is the first card.
4. **A booked service shows twice**: in « Vos réservations », then in the agenda with « Voir ma réservation ».
5. **The date is said twice in a card** (title, then « Réservation jusqu'au mardi 8 décembre à 10 h 00 »), each
   with its year. Nothing says today, tomorrow or which week.
6. **Two kinds of information in one slot.** The foot of a menu card counts seats; the foot of a takeaway card says
   « À emporter ». A menu card never says it is eaten on site.
7. **Two links per card, and on a takeaway day they lead to two places**: the date to the day page, « Commander »
   to the order page. On a menu day both lead to the service page.
8. **« Les restaurants » is under everything**, where a first visitor does not reach it.
9. **The way back loses the filter.** « Tous les services » leads to `/` without the restaurant one had picked.

### The service page

10. **The main action is drawn four ways**: full width or not, by state and by kind of day.
11. **One act, two names and two behaviours.** « Modifier » opens counters in place on a menu day; « Modifier la
    commande » is a link to another page on a takeaway day. Booking is in place, ordering is on its own page.
12. **« Annuler » names two things**: giving up a change, and cancelling the booking.
13. **Cancelling sits beside changing**, same size, same line.
14. **Two states at once**: while a menu booking is changed in place, its old summary stays above the form.
15. **The confirmation is a toast**, and on a phone it covers the buttons below. Without it the booked page looks
    like the unbooked one at a glance: « Vous avez réservé » is the quietest block of the page.
16. **A cancelled service still counts seats** (« 20 places restantes ») and says nothing of the booking the
    account held on it.
17. **The back links do not agree**: « Tous les services » to a place titled « Prochains services »; on the order
    page, the date in lowercase, repeated under the title.
18. **Nothing says when to come** on a menu day (not modelled: design § 3 row 12, for Florian).

### The order form

19. **The items are read twice**: on the day page, then on the order page, before the first choice.
20. **Quantity before choices**, a second stepper labelled « Autres choix » for the same item, quiet actions under
    44 px, and the total only in the button at the bottom of a long page.

### Account, sign-in, shell

21. **Sign-in does not say what for.** Reached from « Se connecter pour réserver » or from `/me`, it is the same
    bare form.
22. **`/me` opens on a section that says its content is elsewhere** (« Vos réservations à venir sont sur la page
    d'accueil »).
23. **Tap targets under 44 px**: header links, fields and back links (40 px), date links of the agenda and text
    links under the forms (22 px), small quiet buttons.
24. **The footer sentence about live seat counts** shows on sign-in, `/me` and the not-found page.

### Emails

25. **A takeaway order is called a booking**: « Réservation confirmée », « Votre réservation est enregistrée »,
    « Vous avez réservé pour demain », where the site says « commande ».
26. **The link of an email lands a signed-out reader on « Se connecter pour réserver »**, though the email says
    « Votre réservation : ».
27. **The sign-up link « ne fonctionne que dans le navigateur où vous avez fait la demande »**: a pupil who signs up
    on a school computer and opens the email on a phone is stuck. What the page says then is to check.

### Found by the extended walk

28. **A day past its cutoff still counts seats** (« 19 places restantes »), and the line « Réservation jusqu'au … »
    disappears exactly when the cutoff becomes the fact that matters.
29. **A full day says so twice**: « Complet » in the status line, « Ce service est complet. » in a note below.
30. **« Commander · 0,00 € » is enabled** with nothing chosen.
31. **Asking a new password for an unknown address answers « Adresse ou mot de passe incorrect. »**: it tells
    whether an account exists, against the wording « Si un compte existe… ». To check as a bug.
32. **A wrong or expired sign-up code** only says the link works in the browser that asked for it; its link
    « Recommencer la création du compte » has the browser's default style.
33. **A success is drawn as a warning**: « Vérifiez votre boîte de réception. » has the orange triangle.
34. **An armed confirmation changes the layout**: on a takeaway day « Modifier la commande » and « Confirmer ? »
    stack at different widths.

## What changed on the main line

In the order of the commits; the decisions are in `design.md` § 9, « The diner side ».

- **Tooling**: `pnpm ux:walk` covers the diner states (full, closed, sold out, guests, cancel, sign-up from a
  service) and writes `ux-walk/tap-areas.md`, the targets under 44 px on a phone.
- **Emails** (25): a takeaway order is a « commande »; no year; the note of the day; the link says to sign in.
- **Password reset** (31): an unknown address gets the « sent » state. Fixed on the page: Convex Auth answers
  `EMAIL_NOT_FOUND` on purpose.
- **Batch 1** (10, 15, 17, 23, 24): targets of 44 px with a test over the diner routes; the toast in the top bar;
  `Actions` for the action rows; `BackLink` on both sides; the footer sentence only where counts show.
- **Batch 2** (11 to 16, 21, 22, 26, 28 to 30, 32 to 34): one name per act; cancel in its own zone with a second
  step and no timer; the form replaces the summary; cancelled, closed, full and after-cancel states; the empty
  order refused; sign-in says what for; a success drawn as one; `/me` on the profile with past bookings by ten.
- **The agenda** (1 to 7, 9): a list by week, one row per restaurant and one link per row, later months folded,
  bookings marked in place, « Vos réservations » capped at three, the way back to the agenda as one left it. On a
  phone the seeded term went from 6,721 px to 3,100 px, and Thursday 3 December from 1,409 px down to 728 px.

Not changed: 8 (« Les restaurants » stays at the bottom: under the filter it pushed the first bookable row below
the fold), 18 (meal time, for Florian), 19 and 20 (the order form: variants), 27 (the sign-up link bound to one
browser is how Convex Auth works; the page now says why a link is refused).

## Variants, for Quentin to pick pieces from

Compared side by side at https://claude.ai/artifact/SV1jggdLLsQj2TtfPVDy1y (private to him), each with the pieces
worth keeping. None is merged.

- `ux/diner-agenda`, `?agenda=list|near|strip`. The main line took the list with the folding of « near ». Open:
  how much a row says; the ribbon of dates as a way to jump, which comes close to the calendar § 3 rules out.
- `ux/diner-order`, `?order=inplace|basket|repaired`. Open: whether ordering moves onto the day page (no `/book`
  for diners), or the page stays and gets the repairs. The agenda's rows already open the day page.
- `ux/diner-booked`, `?booked=first|ticket|status`. Open: whether the booked page turns round (the booking
  first), keeps one shape with a status band, or shows a ticket that the home page and `/me` could reuse. The
  names of the acts and the cancel zone, common to all three, are on the main line.

## Decided without Quentin, to look at

Each is cheap to reverse.

- The toast in the top bar: on a phone it covers the logo and « Mon compte » for 3.5 s. No toast after cancelling.
- A row of the agenda opens the day page on a takeaway day too: ordering is one tap further than before.
- The near window of the agenda (three weeks from the first bookable service, at least three services).
- The year is dropped from dates within twelve months; short dates say « 1er », on the staff side too.
- The cancel zone keeps about 56 px of empty room at rest on a phone, so that nothing moves when it is armed.
- The order form refuses on submit instead of disabling its button.
- « Réservations passées » on `/me` also lists cancelled bookings of future dates.
- Staff pages under a day carry the day in their tab title, from the shared back link.

## Still open

- Staff targets under 44 px: « + Restaurant » of the planning (24 px), « Mes jours / Tous » (42 px),
  « Aujourd'hui » (22 px), the day cells of the month (43 px wide). Staff forms do not use `Actions` yet, and still
  close a form with « Annuler ».
- A toast shown just before a navigation outlives it (« Commande enregistrée. » over the order page reached within
  3.5 s). Closing toasts on navigation would kill the many that are meant to cross one.
- The footer sentence about live counts shows on a service page that no longer counts (cancelled, closed).
- On the order page, after one refused submit, « Faites un choix. » shows as soon as a portion is added.
- Sign-in has no way back to the page it came from. `formatWeekLabel` still writes « 1 – 7 févr. ».
- Nothing in the data says who to contact after the cutoff, nor who cancelled a booking, nor a meal time.
- The walk has no `/me` with real past bookings; `e2e` and the walk leave far-century days behind.

## What Quentin chose (27 November, afternoon)

Asked through the question dialog with the comparison page open; built the same afternoon, no switch left.

- **Order form**: on the day page; one row of pills per portion, the sticky bar, the summary before sending; an
  unpicked required choice « marked right away » (he asked what « choice before portion » meant: a preview of the
  three behaviours settled it).
- **Booked state**: « Visually I like the ticket, I wonder if we should just have a variant of this which is
  collapsed by default and unfolds? », then the one-line ticket: « the unfolded version looks like what we had; you
  can even go fancy with view transitions ». Built as a CSS height transition instead: say so if he wants the
  view transition tried.
- **Agenda**: richer rows (« honestly your call, I'll let you try things »), the ribbon to jump, « Les restaurants »
  in the brand card. The denser row that was dropped is `altB-1-visitor-phone.png` of the session's screenshots:
  items in one sentence, « dès 4,95 € ».

For him to look at: the term is 3,513 px on a phone with the richer rows (3,100 px before, 6,721 px at the start);
the ribbon is not sticky and its ring does not follow the scroll; a visitor's first screen ends 12 px after the
first bookable row; the open ticket right after booking (focus ring around it); the bar's « N choix à faire ».

Found on the way, not fixed: a fresh load of `/?months=…#service-…` overshoots its row by about 200 px;
`AgendaPending` still draws a grid of cards; the ribbon has two values of `aria-current`; after one refused
send a new portion shows « Faites un choix. » at once; a sold-out refusal shows above the button, not on its item.
The bookmarks `ux/diner-agenda`, `ux/diner-order` and `ux/diner-booked` can go once he agrees.

## Leftovers fixed after his « feels pretty good »

One look for a booking (the home page draws the folded ticket), the anchor of a fresh load (cause: the web fonts
arrived after the first, smooth, scroll and rewrapped the rows above), the loading state of the home page, and
« Faites un choix. » shown too early. For him: the chip « Confirmée » repeats on every line of « Vos
réservations »; three tickets are about 8 % taller than the three cards on a phone. Still there: on a slow fresh
load the router shows the generic pending column, not the home page's own; a signed-in account's bookings push
the title down when they arrive; `?months=` is JSON in the URL, so a hand-typed value unfolds nothing.
