import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { isIsoDate } from "@/domain/dates";
import { parisDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { servicesFromQuery } from "@/features/services/services-query";
import { openDayRefusal } from "@/features/staff/open-day-errors";
import { firstFreeDay } from "@/features/staff/open-day-rules";
import { OpenMenuForm } from "@/features/staff/OpenMenuForm";
import { formatLongDate } from "@/intl/dates";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

// `date`: the day a link asks to open (a day of a calendar); a damaged one falls back to the first free day.
const OpenDaySearch = v.object({
  date: v.fallback(v.optional(v.pipe(v.string(), v.check(isIsoDate))), undefined),
});

export const Route = createFileRoute("/staff/$restaurant/open")({
  validateSearch: OpenDaySearch,
  loader: async ({ context }) => {
    const now = Date.now();
    const today = parisDate(now);
    await context.queryClient.ensureQueryData(servicesFromQuery(today));
    return { today, now };
  },
  component: OpenDayPage,
});

const restaurantRoute = getRouteApi("/staff/$restaurant");

const opened = defineMessage<{ date: string }>({
  id: "staff.open.success",
  defaultMessage: "Jour ouvert : {date}.",
  description: "confirmation après l'ouverture d'un jour ; {date} : « jeudi 8 octobre 2026 »",
});

function OpenDayPage() {
  const intl = useIntl();
  const { restaurant } = restaurantRoute.useLoaderData();
  const { today, now } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  const openDays = new Set(
    services.filter((service) => service.restaurant === restaurant.slug).map((s) => s.date),
  );
  const isOpen = (iso: string) => openDays.has(iso);
  const openMenu = useMutation({ mutationFn: useConvexMutation(api.services.openMenu) });
  return (
    <Page
      accent={accentOf(restaurant.slug)}
      kicker={restaurant.name}
      title={
        <FormattedMessage
          id="staff.open.title"
          defaultMessage="Ouvrir un jour"
          description="titre de la page où l'équipe ouvre un jour de service"
        />
      }
      description={
        <FormattedMessage
          id="staff.open.description"
          defaultMessage="Un menu servi sur place, réservé par nombre de couverts."
          description="sous le titre de la page d'ouverture d'un jour : le mode du service qui sera ouvert"
        />
      }
    >
      <OpenMenuForm
        // A link to another day starts the form again.
        key={`${restaurant.slug} ${search.date ?? ""}`}
        restaurant={restaurant}
        today={today}
        now={now}
        initialDate={
          search.date !== undefined && search.date >= today
            ? search.date
            : firstFreeDay(today, isOpen)
        }
        isOpen={isOpen}
        onSubmit={async (day) => {
          try {
            await openMenu.mutateAsync({ restaurant: restaurant.slug, ...day });
          } catch (error) {
            return openDayRefusal(error);
          }
          showToast(intl.formatMessage(opened, { date: formatLongDate(day.date) }));
          void navigate({
            to: "/staff/$restaurant/$date",
            params: { restaurant: restaurant.slug, date: day.date },
          });
          return null;
        }}
      />
    </Page>
  );
}
