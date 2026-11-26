import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { addDays, isIsoDate } from "@/domain/dates";
import { parisDate, type IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import {
  isMenuService,
  servicesBetweenQuery,
  servicesFromQuery,
} from "@/features/services/services-query";
import { openDayRefusal } from "@/features/staff/open-day-errors";
import { OpenMenuForm } from "@/features/staff/OpenMenuForm";
import { formatLongDate } from "@/intl/dates";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

// `restaurant` and `date`: what a link asks to open (the page of a day without a service). A damaged value falls
// back to none, and the form asks.

/** How far back « Reprendre un jour précédent » looks. */
const PAST_DAYS = 365;

/** The past days whose menus can be taken again: a year up to yesterday. */
function pastServicesQuery(today: IsoDate) {
  return servicesBetweenQuery(addDays(today, -PAST_DAYS), addDays(today, -1));
}
const OpenDaySearch = v.object({
  restaurant: v.fallback(v.optional(v.string()), undefined),
  date: v.fallback(v.optional(v.pipe(v.string(), v.check(isIsoDate))), undefined),
});

export const Route = createFileRoute("/staff/open")({
  validateSearch: OpenDaySearch,
  loader: async ({ context }) => {
    const now = Date.now();
    const today = parisDate(now);
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      context.queryClient.ensureQueryData(servicesFromQuery(today)),
      context.queryClient.ensureQueryData(pastServicesQuery(today)),
    ]);
    return { today, now };
  },
  component: OpenDayPage,
});

const opened = defineMessage<{ date: string }>({
  id: "staff.open.success",
  defaultMessage: "Jour ouvert : {date}.",
  description: "confirmation après l'ouverture d'un jour ; {date} : « jeudi 8 octobre 2026 »",
});

function OpenDayPage() {
  const intl = useIntl();
  const { today, now } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  const { data: past } = useSuspenseQuery(pastServicesQuery(today));
  const pastServices = past.filter(isMenuService).toReversed();
  /** The latest menu day of a restaurant, past or coming: the seats it usually opens with. */
  const usualCapacity = (restaurant: string) => {
    const latest = [...past, ...services]
      .filter(isMenuService)
      .findLast((service) => service.restaurant === restaurant);
    return latest === undefined ? null : latest.detail.capacity;
  };
  const isOpen = (restaurant: string, iso: string) =>
    services.some((service) => service.restaurant === restaurant && service.date === iso);
  const preselected = restaurants.find((restaurant) => restaurant.slug === search.restaurant);
  const initialRestaurant = preselected === undefined ? null : preselected.slug;
  const createDraft = useMutation({ mutationFn: useConvexMutation(api.services.createDraft) });
  const updateMenu = useMutation({ mutationFn: useConvexMutation(api.services.updateMenu) });
  const updateItemsDay = useMutation({
    mutationFn: useConvexMutation(api.services.updateItemsDay),
  });
  const publish = useMutation({ mutationFn: useConvexMutation(api.services.publish) });
  return (
    <Page
      accent={initialRestaurant === null ? undefined : accentOf(initialRestaurant)}
      title={
        <FormattedMessage
          id="staff.open.title"
          defaultMessage="Ouvrir un jour"
          description="titre de la page où l'équipe ouvre un jour de service"
        />
      }
    >
      <OpenMenuForm
        // A link to another day starts the form again.
        key={`${initialRestaurant ?? ""} ${search.date ?? ""}`}
        restaurants={restaurants}
        initialRestaurant={initialRestaurant}
        today={today}
        now={now}
        initialDate={search.date !== undefined && search.date >= today ? search.date : ""}
        isOpen={isOpen}
        usualCapacity={usualCapacity}
        pastServices={pastServices}
        onSubmit={async (day) => {
          try {
            if (day.mode === "menu") {
              const { mode, restaurant, date, ...menu } = day;
              const serviceId = await createDraft.mutateAsync({ restaurant, date, mode });
              await updateMenu.mutateAsync({ serviceId, ...menu });
              await publish.mutateAsync({ serviceId });
            } else {
              const { mode, restaurant, date, ...texts } = day;
              const serviceId = await createDraft.mutateAsync({ restaurant, date, mode });
              await updateItemsDay.mutateAsync({ serviceId, ...texts });
            }
          } catch (error) {
            return openDayRefusal(error);
          }
          showToast(intl.formatMessage(opened, { date: formatLongDate(day.date) }));
          void navigate({
            to: "/staff/$restaurant/$date",
            params: { restaurant: day.restaurant, date: day.date },
          });
          return null;
        }}
      />
    </Page>
  );
}
