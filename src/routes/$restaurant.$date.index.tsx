import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { parisDate, type IsoDate } from "@/domain/paris";
import { activeBookingOn, loadMyBookings } from "@/features/booking/bookings-query";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery, type Restaurant } from "@/features/restaurants/restaurant-query";
import { bookingState } from "@/features/services/service-state";
import { ServiceBooking } from "@/features/services/ServiceBooking";
import { ServiceDetails } from "@/features/services/ServiceDetails";
import { serviceQuery, type Service } from "@/features/services/services-query";
import { meQuery } from "@/features/session/me";
import { PagePending } from "@/features/shell/PagePending";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { ChevronPrevIcon } from "@/ui/icons";
import { Page } from "@/ui/layout/Page";

import styles from "@/routes/-service.module.css";

// The page of one service: what it serves, its prices, the seats left, until when, and booking. The loader fixes
// « today » and « now »: rendering never reads the clock.
export const Route = createFileRoute("/$restaurant/$date/")({
  loader: async ({ context, params }) => {
    const now = Date.now();
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      context.queryClient.ensureQueryData(serviceQuery(params.restaurant, params.date)),
      loadMyBookings(context.queryClient),
    ]);
    return { today: parisDate(now), now };
  },
  pendingComponent: PagePending,
  component: ServicePage,
});

function ServicePage() {
  const { restaurant: slug, date } = Route.useParams();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(serviceQuery(slug, date));
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  if (restaurant === undefined) return <UnknownRestaurant />;
  if (service === null) return <NoService restaurant={restaurant} date={date} />;
  return <OneService restaurant={restaurant} service={service} />;
}

function BackHome() {
  return (
    <Link to="/" className={styles["back"]}>
      <ChevronPrevIcon />
      <FormattedMessage
        id="service.back"
        defaultMessage="Tous les services"
        description="lien de la page d'un service vers l'agenda de l'accueil"
      />
    </Link>
  );
}

function HomeAction() {
  return (
    <div>
      <ButtonLink to="/" variant="primary">
        <FormattedMessage
          id="service.empty.home"
          defaultMessage="Voir les prochains services"
          description="lien d'une page de service vide (jour sans service, restaurant inconnu) vers l'accueil"
        />
      </ButtonLink>
    </div>
  );
}

/** The restaurant's name, in its colour, above the day. */
function RestaurantName({ restaurant }: { restaurant: Restaurant }) {
  return <span className={styles["restaurant"]}>{restaurant.name}</span>;
}

function UnknownRestaurant() {
  return (
    <Page
      back={<BackHome />}
      title={
        <FormattedMessage
          id="service.unknownRestaurant.title"
          defaultMessage="Restaurant introuvable"
          description="titre de la page d'un service dont l'adresse ne nomme aucun des restaurants"
        />
      }
    >
      <p className={styles["empty"]}>
        <FormattedMessage
          id="service.unknownRestaurant.text"
          defaultMessage="Cette adresse ne correspond à aucun des deux restaurants."
          description="page d'un service dont l'adresse ne nomme aucun des restaurants"
        />
      </p>
      <HomeAction />
    </Page>
  );
}

function NoService({ restaurant, date }: { restaurant: Restaurant; date: IsoDate }) {
  return (
    <Page
      back={<BackHome />}
      accent={accentOf(restaurant.slug)}
      kicker={<RestaurantName restaurant={restaurant} />}
      title={formatLongDate(date)}
    >
      <p className={styles["empty"]}>
        <FormattedMessage
          id="service.none"
          defaultMessage="Le restaurant n'ouvre pas ce jour-là."
          description="page d'un jour où le restaurant n'a pas de service"
        />
      </p>
      <HomeAction />
    </Page>
  );
}

function OneService({ restaurant, service }: { restaurant: Restaurant; service: Service }) {
  const { today, now } = Route.useLoaderData();
  const { data: me } = useSuspenseQuery(meQuery);
  const { bookings = [] } = useMyBookings();
  const role = me === null ? null : me.role;
  const state = bookingState(service, today, now, role);
  return (
    <Page
      back={<BackHome />}
      accent={accentOf(restaurant.slug)}
      kicker={<RestaurantName restaurant={restaurant} />}
      title={formatLongDate(service.date)}
    >
      <ServiceDetails
        service={service}
        tier={me === null ? null : me.tier}
        showCutoff={state !== "cancelled" && state !== "past" && now < service.closesAt}
      />
      {state === "past" ? (
        <Note tone="warning">
          <FormattedMessage
            id="service.past"
            defaultMessage="Ce service est passé."
            description="page d'un service d'un jour passé"
          />
        </Note>
      ) : (
        <ServiceBooking
          service={service}
          today={today}
          now={now}
          role={role}
          booking={activeBookingOn(bookings, service.id)}
        />
      )}
    </Page>
  );
}
