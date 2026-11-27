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
