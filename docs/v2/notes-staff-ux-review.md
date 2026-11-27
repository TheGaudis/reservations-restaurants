# Notes: the UX review of the staff area (26 and 27 November 2026)

What was reviewed and changed in the staff area, what made each change right, and what carries over to a review of
the diner side (`/`, `/:restaurant/:date`, `/:restaurant/:date/book`, `/me`, sign-in and sign-up). Written for a
session that starts that review with no other context. The decisions themselves are in `design.md` § 9; the plan log
has the implementation traps. This file is the reasoning and the method.

## How the review went

The order mattered more than any single change.

1. **Variants before a pick.** How staff browse days was built three ways behind `?view=` on a side bookmark
   (`ux/staff-days`), on a seeded term (`seed:term`), and compared in a private page with phone and desktop
   screenshots. Quentin's answer was not one of the three: he kept all three, each for the job it does best (a list
   and a month to browse, the strip around one day). A recommendation of one variant would have lost that.
2. **Merge, then look at the whole.** Once merged, the screens were each fine and the area was not: Quentin's
   reaction was « there's something which doesn't really work… how you get to the pages, what's selected in the top
   nav ». The review that followed looked at no screen in isolation: it listed every way into and out of each page,
   and what the navigation said at each step.
3. **Findings as a numbered list, each one a mismatch**, then a reorganisation, then only the decisions that were
   his, through the question dialog (three questions, each with a recommended option).
4. **« What else would you improve »** produced twelve items ordered by cost: layout only first, backend last. He
   answered « do all this ».
5. **He then found what screenshots do not show**: an inconsistency between two ways of doing one thing, a dash
   that was too heavy, an animation that bounced, buttons that should have been links. Expect this round, and make
   it cheap: the dev site deployed after every commit is what he looks at.

## What was wrong, and the rule behind each fix

Each is a rule to test the diner side against.

- **The navigation must say where one is.** The tabs mixed a shortcut (« Prochain service »), a place
  (« Planning »), an action (« Nouveau jour ») and admin settings; on a day page no tab was selected. Now the area
  is a hierarchy (planning → a day → an action on that day), the selected entry is the same on every page below a
  place, and a bar with one destination is not drawn at all (plain staff see no tab bar).
- **One screen, one address, one nav state.** `/staff` and `/staff/:restaurant/:date` drew the same screen under
  two states. The landing became a place of its own (the planning) with the shortcut pinned on it as a card.
- **An action is a button where its object is, not a destination.** « Nouveau jour » left the tabs for the title
  line of the planning.
- **Two links with one name lead to one place.** The « Planning » tab opened on today and the strip's « Planning »
  on the day shown. Coming back now always returns to where one was: the date, and the view (`view` is retained
  across the area with `retainSearchParams`).
- **A control sits on what it changes.** Filters above a day page filtered the strip, and on the landing they
  swapped the day underneath. Filters now live only where they filter what one sees.
- **Controls that look alike do alike.** The view toggle sat with the filters and read as a third filter; it moved
  to the title line.
- **Every page below a place has a way back up, at the top**, naming where it leads (« ‹ Mar. 6 oct. · Aristide »).
  A page then says its context once: the kicker that repeated it was removed.
- **One act, one affordance, one position.** « Créer » was a button at the right of an empty row and « + Aristide »
  a quiet link at the left of a half-filled one. Quentin saw it at once. Now every date ends with the same
  « + {restaurant} » links.
- **Open on what matters now.** The list opened on Monday, so by Thursday today was below three faded rows. Past
  days of the week fold into one line; an empty week is one row, not five.
- **The same information for the same kind of thing.** A menu day showed « 22 / 30 réservés », a takeaway day only
  « À emporter · 3 plats ». It now shows its order count.
- **What one needs to decide comes first.** Whether online booking is still open was near the bottom of the day
  page; it is now one line under the title. The action used most (« Ajouter une réservation ») sits above the list
  it grows, not below thirty rows.
- **A destructive action does not sit among routine ones.** « Annuler le service » has its own zone at the bottom,
  with a sentence that says what it does.
- **A tap does one thing.** In the month grid a tap opened the day when the date had one service and only picked
  the date otherwise. It now always picks; days open from the rows.
- **The unit of browsing is the date.** Two restaurants open on one date sit under one date everywhere (two rows,
  two marks, one card with two links), in the order of the restaurants list, each in its colour.
- **A label keeps its promise.** « Prochain service » showed a followed day three weeks away. It now shows the
  soonest service, and the next followed day beside it when they differ.
- **On a phone, stack rather than cut.** The two-restaurant card of the strip was wider than the screen; the fixed
  back cell took a quarter of the width. Both changed shape on a narrow screen instead of scrolling out of view.
- **Repeated work gets a batch.** Thirty drafts one at a time became a calendar where several dates are picked;
  the dishes of an earlier day can be copied.

## What Quentin notices

Signals of taste from this review, to apply before he has to say them again.

- Inconsistency between two things that do the same job, in position as much as in look.
- Navigation state: what is selected, where a link lands, whether « back » returns to where he was.
- Craft details: a dash too heavy (thick bars are drawn with fine square dashes, tokens `--draft-dash` and
  `--draft-dash-period`), an animation that changes the size of its container (the segmented control now keeps its
  width, measured frame by frame in a test).
- Semantics: a control that only changes the URL is a link (`SegmentedLinks`), not a button calling `navigate`.
- He keeps good ideas from every option rather than choosing one. Offer the pieces, not only a winner.
- The existing look stays (tokens, restaurant colours, cards). A reorganisation changes structure, not identity.
- He reads short findings and a recommendation, and answers decisions in the question dialog. A decision taken
  without him is fine when it is cheap to reverse, named as such in `design.md`, and listed in the summary.

## Method that worked

- **Look at pictures, not code.** `pnpm ux:walk` writes every screen per role at 390 × 844 and 1280 × 900 into
  `ux-walk/`. Read them before and after each change; take a close-up at twice the scale for a detail (a dash, a
  focus ring). A walk on a seeded term (`seed:term`) shows the density problems a demo of four days hides.
- **Walk paths, not screens.** For each task: how does one get here, what does the navigation show, what does
  « back » do, where does one land after the action (create, cancel, discard, sign in). Most findings were on the
  seams.
- **Ask of every element what kind of thing it is**: a place, a shortcut, an action, a filter, a setting. Two
  kinds in one row is a finding.
- **Count the taps of the most frequent task** on a phone, then check what the first screenful shows without
  scrolling.
- **Rules in pure code with tables.** Every rule of what shows where (`browse.ts`, `next-service.ts`) is a function
  with an `it.each` table; the components only draw. That is what made twelve changes in a day safe.
- **One reviewable commit per idea**, `pnpm check` before each, the dev site deployed after each, the `v2`
  bookmark left where Quentin last reviewed.
- **Headless screenshots hide classic scrollbars**: Playwright passes `--hide-scrollbars`, so a scrollbar that takes
  room on a desktop with a mouse never shows in `ux-walk/`. Check a sideways list with a scratch Playwright script
  launched with `ignoreDefaultArgs: ["--hide-scrollbars"]`, at twice the scale, then again with
  `--enable-features=OverlayScrollbar`.
- **Measure what the eye argues about**: the width of a control during its animation, the contrast of faded text
  (fading by opacity failed axe; muted colours and `color-mix` did not).
- **Measure tap areas and scroll axes on a phone; screenshots cannot show them.** Emulate a phone (390 × 844,
  `hasTouch`, `isMobile`), sample `document.elementFromPoint` around each link and button as a tap resolves it
  (`src/test/touch.ts`), and drag with raw touch events (`Input.dispatchTouchEvent` over CDP), recording
  `scrollLeft`, `scrollTop` and `scrollY` on every frame. That found a card whose link covered half of it, snapping
  that moved the strip after the finger left, and a reveal that scrolled the page.

## Pieces built that the diner side can reuse

- `src/ui/toggle/SegmentedLinks` (with `SegmentLink`): a segmented control whose segments are links, for a filter
  or view kept in the URL. The home page's restaurant filter already uses it. `ViewToggle` and `SegmentedRadio`
  share its styles (`src/ui/segmented.module.css`) and its constant-width animation.
- `src/ui/calendar/MultiDateCalendar` and `src/ui/form/MultiDateField`: a month grid of toggle buttons with
  disabled and « taken » dates, keyboard navigation, and the chosen dates as chips.
- `src/ui/reveal.ts` (`revealSideways`): a ref callback that opens a sideways list on one of its items, no effect.
- `src/features/staff/StaffBackLink.tsx`: the back link at the top of a sub-page; the public back links use the
  same chevron.
- `src/features/staff/browse.ts`: ranges, grouping by date in restaurant order, `planningTarget` (where a list
  opens for a date). The pattern, more than the code, carries over.
- `src/features/staff/PlannedDateRow.tsx` (`DaySummary`): one row component drawn by the list, the month's week and
  the pinned card. One component per thing, wherever it shows.
- `src/test/widths.ts`: samples an element's width on every animation frame.
- A router trap: TanStack's `Link` sets `data-status="active"` and `aria-current="page"` on an active link, which
  overwrote our own `data-status`. Use another attribute name (`data-day-status`) and set `aria-current` yourself.

## Still open on the staff side

- Left from the review: the toast covers the buttons on a phone; an undo for discard and cancel.
- For Quentin to confirm: the copy page lists up to 20 earlier days without paging; the « déjà pris » mark of the
  calendar is faint; the « + {restaurant} » links add height to the list on a phone; draft bars in the month grid
  on a phone are square dashes beside rounded pills.
- Not seen signed in after the last change (sign-in was rate limited): the planning with its filters as links.

## Carrying this to the diner side

The diner side was not reviewed in this pass. What follows is where to look, not what is wrong.

- **Its decisions stand unless Quentin reopens them**: diners think by day, one agenda for both restaurants, the
  restaurant as a filter, no calendar on the diner side, no page per restaurant, a booking has no page of its own,
  one tap books one seat (`design.md` § 3 points 10 and 11, § 9). Do not bring the month view over because it
  exists; if a review argues for it, that is a question for him, with the variant shown.
- **The users differ.** Staff come daily and know the vocabulary. A diner comes a few times a term, often from a
  phone, sometimes signed out, sometimes from an emailed link. Weigh first-visit clarity over density.
- **Paths to walk**, each signed out, signed in without a booking, and signed in with one: find a meal and book
  it; book with guests; order on a takeaway day with options; change or cancel before the cutoff, and what the
  page says after it; arrive from the confirmation or reminder email; sign up from a service and come back to it;
  fill in the missing name and tier in place; a full day, a cancelled day, a day past its cutoff; `/me` and past
  bookings; what a staff member sees on a public page.
- **Run `badTapAreas` and `pageOverflowX` (`src/test/touch.ts`) on its screens at 390 px.** Measured on 27 November,
  not fixed: the header links « Équipe » and « Mon compte », fields and the back link « Tous les services » are
  40 px tall; the date links of the home page are 22 px tall. No page scrolls sideways.
- **Questions the staff rules raise there**: what does the top bar say on each page, and is anything selected?
  Does « back » from a service return to the agenda where one was (filter, scroll)? Is each act (book, order,
  change, cancel) one affordance in one position on both kinds of day? Do a menu day and a takeaway day give the
  same kinds of information on a card? Is the first screenful of the agenda the next thing one can book, and of a
  service page what one needs to decide? Is cancelling apart from routine actions? Is the cutoff stated where the
  decision is made? What does one see after each action, and can one tell it worked without the toast?
- **Variants are worth their cost where the structure is in question** (the agenda's cards, the order form on a
  phone), not for details. Put them on a side bookmark with a comparison page, and let Quentin pick pieces.

## Running the review unattended

- Read `CLAUDE.md`, `design.md`, `plan.md` (« How to use this file » and « UX pass »), then this file. Start with
  `pnpm build`, a local backend and `pnpm ux:walk`; seed a term so lists are long.
- Take the option cheapest to reverse where a choice is Quentin's, write it in `design.md` as decided without him,
  and list every such choice in the final summary with what he should look at. Keep for him what changes a
  decision of `design.md` § 3 or § 9.
- One writer per checkout. A second task that touches other files starts at once in its own jj workspace instead
  of waiting behind the first (setup in the plan log and in the session memory). Subagents get a `model`: `opus`
  for implementation, `sonnet` for mechanical work.
- A brief for a subagent that worked: the context and who decided what, the behaviour wanted point by point, the
  tests expected, the docs to update, the checks to run, « look at the screenshots at both sizes and fix what
  looks wrong », and a report with deviations and doubts. The doubts were where the next round of fixes came from.
- `pnpm check` before each commit
  (`PLAYWRIGHT_CHROMIUM_EXECUTABLE=/run/current-system/sw/bin/google-chrome` on Quentin's machine). `pnpm test:e2e`
  signs up many accounts: after a few runs in an hour the sign-up limit answers « Trop de tentatives », which is
  not a code failure; run the spec that matters alone, and say what could not be run.
- After each commit that changes what the site shows: `pnpm deploy:cloudflare` (the development site only). Never
  move the `v2` bookmark past what Quentin reviewed; never push.
