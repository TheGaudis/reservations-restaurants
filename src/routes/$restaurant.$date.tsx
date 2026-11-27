import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { parisDate, type IsoDate } from "@/domain/paris";
import {
  activeBookingOn,
  isMenuBooking,
  isOrder,
  loadMyBookings,
} from "@/features/booking/bookings-query";
import { BookingsError } from "@/features/booking/BookingsError";
import { ItemsOrder } from "@/features/booking/ItemsOrder";
import { MenuBooking } from "@/features/booking/MenuBooking";
import { factsOf, standingOf, type Standing } from "@/features/booking/service-view";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery, type Restaurant } from "@/features/restaurants/restaurant-query";
import { ItemsDetails } from "@/features/services/ItemsDetails";
import { bookingState } from "@/features/services/service-state";
import { ServiceDetails } from "@/features/services/ServiceDetails";
import {
  isItemsService,
  isMenuService,
  serviceQuery,
  type ItemsService,
  type MenuService,
  type Service,
} from "@/features/services/services-query";
import { useAgendaReturn } from "@/features/services/use-agenda-return";
import { hasRole, meQuery } from "@/features/session/me";
import { PagePending } from "@/features/shell/PagePending";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Skeleton } from "@/ui/feedback/Skeleton";
import { Actions } from "@/ui/layout/Actions";
import { BackLink } from "@/ui/layout/BackLink";
import { Page } from "@/ui/layout/Page";

import styles from "@/routes/-service.module.css";

// The page of one service: what it serves, its prices, the seats left, until when, and booking in `menu` mode,
// which then shows the booking; in `items` mode, the way to the order page, then the order. The loader fixes « today » and « now »: rendering never reads the clock.
export const Route = createFileRoute("/$restaurant/$date")({
  staticData: { liveCounts: true },
  // A segment that is not a calendar day is a 404.
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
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

/** Back to the agenda of the home page as one left it, named by its title. */
function BackHome() {
  return (
    <BackLink {...useAgendaReturn()}>
      <FormattedMessage
        id="service.back"
        defaultMessage="Prochains services"
        description="lien en haut de la page d'un service, précédé d'une flèche : revient à l'agenda de l'accueil, qui porte ce titre"
      />
    </BackLink>
  );
}

function HomeAction() {
  return (
    <Actions>
      <ButtonLink to="/" variant="primary">
        <FormattedMessage
          id="service.empty.home"
          defaultMessage="Voir les prochains services"
          description="lien d'une page de service vide (jour sans service, restaurant inconnu) vers l'accueil"
        />
      </ButtonLink>
    </Actions>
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

/** A day without service, or with a draft, which only staff know of: they get the way to its staff page. */
function NoService({ restaurant, date }: { restaurant: Restaurant; date: IsoDate }) {
  const { data: me } = useSuspenseQuery(meQuery);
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
      {me !== null && hasRole(me.role, "staff") ? (
        <Actions>
          <ManageLink restaurant={restaurant.slug} date={date} />
        </Actions>
      ) : null}
    </Page>
  );
}

/** For staff: the staff page of the same day, with its bookings. */
function ManageLink({ restaurant, date }: { restaurant: string; date: IsoDate }) {
  return (
    <ButtonLink to="/staff/$restaurant/$date" params={{ restaurant, date }}>
      <FormattedMessage
        id="service.manage"
        defaultMessage="Gérer"
        description="lien de la page d'un service vers sa page côté équipe, montré à l'équipe seulement"
      />
    </ButtonLink>
  );
}

function OneService({ restaurant, service }: { restaurant: Restaurant; service: Service }) {
  const { today, now } = Route.useLoaderData();
  const { data: me } = useSuspenseQuery(meQuery);
  const { bookings } = useMyBookings();
  const role = me === null ? null : me.role;
  const standing = standingOf({ service, bookings: bookings ?? [], role, today, now });
  const facts = factsOf(
    bookingState(service, today, now, role),
    standing.kind,
    now < service.closesAt,
  );
  return (
    <Page
      back={
        <div className={styles["top"]}>
          <BackHome />
          {me !== null && hasRole(me.role, "staff") ? (
            <ManageLink restaurant={service.restaurant} date={service.date} />
          ) : null}
        </div>
      }
      accent={accentOf(restaurant.slug)}
      kicker={<RestaurantName restaurant={restaurant} />}
      title={formatLongDate(service.date)}
    >
      {isMenuService(service) ? (
        <>
          <ServiceDetails service={service} tier={me === null ? null : me.tier} facts={facts} />
          <Booking service={service} standing={standing} />
        </>
      ) : null}
      {isItemsService(service) ? (
        <>
          <ItemsDetails service={service} facts={facts} />
          <Order service={service} standing={standing} />
        </>
      ) : null}
    </Page>
  );
}

/** The booking block, once the account's bookings are known: whether it books or shows its booking depends on them. */
function Booking({ service, standing }: { service: MenuService; standing: Standing }) {
  const { today, now } = Route.useLoaderData();
  const { data: me } = useSuspenseQuery(meQuery);
  const { bookings, failed, retry } = useMyBookings();
  if (bookings === undefined) {
    return failed ? <BookingsError onRetry={retry} /> : <Skeleton shape="card" />;
  }
  const booking = activeBookingOn(bookings, service.id);
  return (
    <MenuBooking
      service={service}
      me={me}
      booking={booking !== undefined && isMenuBooking(booking) ? booking : undefined}
      cancelledWith={
        standing.kind === "serviceCancelled" && isMenuBooking(standing.booking)
          ? standing.booking
          : undefined
      }
      today={today}
      now={now}
    />
  );
}

/** The order block of a takeaway day, once the account's bookings are known. */
function Order({ service, standing }: { service: ItemsService; standing: Standing }) {
  const { today, now } = Route.useLoaderData();
  const { data: me } = useSuspenseQuery(meQuery);
  const { bookings, failed, retry } = useMyBookings();
  if (bookings === undefined) {
    return failed ? <BookingsError onRetry={retry} /> : <Skeleton shape="card" />;
  }
  const booking = activeBookingOn(bookings, service.id);
  return (
    <ItemsOrder
      service={service}
      me={me}
      order={booking !== undefined && isOrder(booking) ? booking : undefined}
      cancelledWith={standing.kind === "serviceCancelled"}
      today={today}
      now={now}
    />
  );
}
