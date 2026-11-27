import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { parisDate } from "@/domain/paris";
import { splitBookings } from "@/features/booking/booking-state";
import { activeBookingOn, loadMyBookings } from "@/features/booking/bookings-query";
import { BookingsErrorLine } from "@/features/booking/BookingsError";
import { UpcomingBookings } from "@/features/booking/UpcomingBookings";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { byDate, offerOf, type AgendaEntry } from "@/features/services/agenda";
import { AgendaList } from "@/features/services/AgendaList";
import { bookingState } from "@/features/services/service-state";
import { servicesFromQuery } from "@/features/services/services-query";
import { rememberAgenda, type AgendaSearch } from "@/features/services/use-agenda-return";
import { meQuery } from "@/features/session/me";
import { useSession } from "@/features/session/session-context";
import { BrandCard } from "@/features/shell/BrandCard";
import { AgendaPending } from "@/features/shell/PagePending";
import { SegmentedLinks, SegmentLink } from "@/ui/toggle/SegmentedLinks";

import styles from "@/routes/-index.module.css";

const filterLabel = defineMessage({
  id: "home.filter.label",
  defaultMessage: "Restaurant affiché",
  description: "nom du groupe de liens qui filtre les services de l'accueil par restaurant",
});

const allRestaurants = defineMessage({
  id: "home.filter.all",
  defaultMessage: "Tous",
  description: "segment du filtre de l'accueil qui montre les services des deux restaurants",
});

/** Value of the « all restaurants » segment; never a slug, and never written in the URL. */
const ALL = "";

// Reference for a page that reads the backend: the loader preloads every query, the component reads them with
// suspense queries, and the router's pending and error components cover the rest. The loader also fixes « today »
// and « now », so that rendering never reads the clock.
export const Route = createFileRoute("/")({
  staticData: { liveCounts: true },
  // `restaurant`: the slug of the only restaurant whose services are listed. A slug that is not one shows all.
  validateSearch: v.object({
    restaurant: v.fallback(v.optional(v.string()), undefined),
    // The later months unfolded (« 2026-12 »), so that the way back from a service finds them open.
    months: v.fallback(
      v.optional(v.array(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}$/u)))),
      undefined,
    ),
    // `all`: every booking to come is named above the agenda, not only the soonest few.
    bookings: v.fallback(v.optional(v.picklist(["all"])), undefined),
  }),
  loader: async ({ context }) => {
    const now = Date.now();
    const today = parisDate(now);
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      context.queryClient.ensureQueryData(servicesFromQuery(today)),
      loadMyBookings(context.queryClient),
    ]);
    return { today, now };
  },
  pendingComponent: AgendaPending,
  component: HomePage,
  // What the way back from a service page returns to.
  onEnter: ({ search }: { search: AgendaSearch }) => rememberAgenda(search),
  onStay: ({ search }: { search: AgendaSearch }) => rememberAgenda(search),
});

// From top to bottom: what the account booked, then the open days of both restaurants in date order, whatever the
// width of the screen, then a word about each restaurant.
function HomePage() {
  const intl = useIntl();
  const { today, now } = Route.useLoaderData();
  const search = Route.useSearch();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  const { data: me } = useSuspenseQuery(meQuery);
  const session = useSession();
  const { bookings = [], failed, retry } = useMyBookings();
  const { upcoming } = splitBookings(bookings, today);
  const names = new Map(restaurants.map((restaurant) => [restaurant.slug, restaurant.name]));
  const only =
    search.restaurant !== undefined && names.has(search.restaurant) ? search.restaurant : ALL;
  const open = services.filter(
    (service) => service.status === "open" && (only === ALL || service.restaurant === only),
  );
  const role = me?.role ?? null;
  const entries = open.map((service): AgendaEntry => {
    const booking = activeBookingOn(bookings, service.id);
    return {
      service,
      restaurantName: names.get(service.restaurant) ?? service.restaurant,
      offer: offerOf(service, bookingState(service, today, now, role), booking !== undefined),
      booking,
    };
  });
  const slugs = restaurants.map((restaurant) => restaurant.slug);
  return (
    <main className={styles["main"]}>
      <h1 className="visually-hidden">
        <FormattedMessage
          id="home.title"
          defaultMessage="Réservations"
          description="titre de la page d'accueil, lu par les lecteurs d'écran : la barre du haut montre déjà le nom du site"
        />
      </h1>
      {/* Not while the stored session is being checked: the card would flash before a signed-in account. */}
      {me === null && !session.loading ? (
        <BrandCard restaurantNames={restaurants.map((restaurant) => restaurant.name)} />
      ) : null}
      {failed ? <BookingsErrorLine onRetry={retry} /> : null}
      {me === null || upcoming.length === 0 ? null : (
        <section className={styles["section"]} aria-labelledby="home-bookings">
          <h2 id="home-bookings" className={styles["title"]}>
            <FormattedMessage
              id="home.bookings.title"
              defaultMessage="Vos réservations"
              description="titre de la section de l'accueil qui liste les réservations à venir du compte"
            />
          </h2>
          <UpcomingBookings bookings={upcoming} today={today} all={search.bookings === "all"} />
        </section>
      )}
      <section className={styles["section"]} aria-labelledby="home-agenda">
        <div className={styles["head"]}>
          <h2 id="home-agenda" className={styles["title"]}>
            <FormattedMessage
              id="home.agenda.title"
              defaultMessage="Prochains services"
              description="titre de la section de l'accueil qui liste les jours ouverts, du plus proche au plus lointain"
            />
          </h2>
          <SegmentedLinks
            aria-label={intl.formatMessage(filterLabel)}
            size="small"
            className={styles["filter"]}
          >
            <SegmentLink
              to="/"
              search={(previous) => ({ ...previous, restaurant: undefined })}
              replace
              resetScroll={false}
              current={only === ALL}
            >
              {intl.formatMessage(allRestaurants)}
            </SegmentLink>
            {restaurants.map((restaurant) => (
              <SegmentLink
                key={restaurant.slug}
                to="/"
                search={(previous) => ({ ...previous, restaurant: restaurant.slug })}
                replace
                resetScroll={false}
                current={only === restaurant.slug}
              >
                {restaurant.name}
              </SegmentLink>
            ))}
          </SegmentedLinks>
        </div>
        {open.length === 0 ? (
          <p className={styles["empty"]}>
            {only === ALL ? (
              <FormattedMessage
                id="home.empty"
                defaultMessage="Aucun service n'est ouvert pour le moment."
                description="accueil sans aucun service à venir"
              />
            ) : (
              <FormattedMessage
                id="home.empty.filtered"
                defaultMessage="Aucun service n'est ouvert pour le moment dans ce restaurant."
                description="accueil filtré sur un restaurant qui n'a aucun service à venir"
              />
            )}
          </p>
        ) : (
          <AgendaList
            dates={byDate(entries, slugs)}
            lanes={restaurants.filter((restaurant) => only === ALL || restaurant.slug === only)}
            today={today}
            tier={me?.tier ?? null}
            unfolded={search.months ?? []}
          />
        )}
      </section>
      <section className={styles["section"]} aria-labelledby="home-restaurants">
        <h2 id="home-restaurants" className={styles["title"]}>
          <FormattedMessage
            id="home.restaurants.title"
            defaultMessage="Les restaurants"
            description="titre de la section de l'accueil qui présente chaque restaurant en une phrase"
          />
        </h2>
        <ul className={styles["restaurants"]}>
          {restaurants.map((restaurant) => (
            <li key={restaurant.slug} data-accent={accentOf(restaurant.slug)}>
              <h3 className={styles["restaurantName"]}>{restaurant.name}</h3>
              <p className={styles["restaurantText"]}>{restaurant.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
