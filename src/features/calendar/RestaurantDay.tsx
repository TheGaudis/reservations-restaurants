import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";

import type { IsoDate } from "@/domain/paris";
import { activeBookingOn } from "@/features/booking/bookings-query";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { shownServicesQuery } from "@/features/calendar/calendar-search";
import { RestaurantCalendar } from "@/features/calendar/RestaurantCalendar";
import { accentOf } from "@/features/restaurants/accent";
import { ServiceBooking } from "@/features/services/ServiceBooking";
import { NoServiceCard, ServiceCard } from "@/features/services/ServiceCard";
import { serviceQuery } from "@/features/services/services-query";
import { meQuery } from "@/features/session/me";
import { Page } from "@/ui/layout/Page";

const restaurantRoute = getRouteApi("/$restaurant");

interface RestaurantDayProps {
  /** Day of the route; `undefined` on the restaurant's own page, which shows today. */
  date: IsoDate | undefined;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
}

/**
 * Column of a restaurant: its name, what it serves, its calendar, then the card of the selected day. Screen of
 * `/$restaurant` and of `/$restaurant/$date`, whose loaders preload what it reads.
 */
export function RestaurantDay({ date, today, now }: RestaurantDayProps) {
  const { restaurant } = restaurantRoute.useLoaderData();
  const search = restaurantRoute.useSearch();
  const selected = date ?? today;
  const { data: services } = useSuspenseQuery(
    shownServicesQuery(restaurant.slug, search, selected),
  );
  const { data: service } = useSuspenseQuery(serviceQuery(restaurant.slug, selected));
  const { data: me } = useSuspenseQuery(meQuery);
  const { bookings = [] } = useMyBookings();
  const past = selected < today;
  return (
    <Page
      accent={accentOf(restaurant.slug)}
      title={restaurant.name}
      description={restaurant.description}
    >
      <RestaurantCalendar
        restaurant={restaurant.slug}
        date={date}
        today={today}
        now={now}
        search={search}
        services={services}
      />
      {service === null ? (
        <NoServiceCard date={selected} past={past} />
      ) : (
        <ServiceCard service={service} variant="detail" past={past}>
          <ServiceBooking
            service={service}
            today={today}
            now={now}
            role={me?.role ?? null}
            booking={activeBookingOn(bookings, service.id)}
          />
        </ServiceCard>
      )}
    </Page>
  );
}
