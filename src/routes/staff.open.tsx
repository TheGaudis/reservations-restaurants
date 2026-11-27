import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { isIsoDate } from "@/domain/dates";
import { parisDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { planningTarget } from "@/features/staff/browse";
import { CreateDraftForm } from "@/features/staff/CreateDraftForm";
import { draftRefusal } from "@/features/staff/open-day-errors";
import { loadStaffDays, staffDaysQuery } from "@/features/staff/staff-service-query";
import { PlanningBackLink } from "@/features/staff/StaffBackLink";
import { formatLongDate } from "@/intl/dates";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

// `restaurant` and `date`: what a link asks to create (the page of a day without a service). A damaged value falls
// back to none, and the form asks. The date is chosen first, unless it is past or the restaurant already has it.
const NewDaySearch = v.object({
  restaurant: v.fallback(v.optional(v.string()), undefined),
  date: v.fallback(v.optional(v.pipe(v.string(), v.check(isIsoDate))), undefined),
});

export const Route = createFileRoute("/staff/open")({
  validateSearch: NewDaySearch,
  loader: async ({ context }) => {
    const today = parisDate(Date.now());
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      loadStaffDays(context.queryClient, today),
    ]);
    return { today };
  },
  pendingComponent: PagePending,
  component: NewDayPage,
});

const title = defineMessage({
  id: "staff.open.title",
  defaultMessage: "Nouveau jour",
  description: "titre de la page où l'équipe crée un jour, en brouillon",
});
const created = defineMessage<{ date: string }>({
  id: "staff.open.success",
  defaultMessage: "Brouillon créé : {date}.",
  description:
    "confirmation après la création d'un jour en brouillon ; {date} : « jeudi 8 octobre 2026 »",
});
const createdSeveral = defineMessage<{ count: number }>({
  id: "staff.open.success.several",
  defaultMessage: "{count, number} brouillons créés.",
  description:
    "confirmation après la création de plusieurs jours en brouillon d'un coup, sur le planning",
});

function NewDayPage() {
  const intl = useIntl();
  const { today } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: days } = useSuspenseQuery(staffDaysQuery(today));
  const isOpen = (restaurant: string, iso: string) =>
    days.some((day) => day.restaurant === restaurant && day.date === iso);
  const view = Route.useSearch({ select: (current) => current.view }) ?? "list";
  const preselected = restaurants.find((restaurant) => restaurant.slug === search.restaurant);
  const initialRestaurant = preselected === undefined ? null : preselected.slug;
  const { date } = search;
  const initialDates =
    date === undefined ||
    date < today ||
    (initialRestaurant !== null && isOpen(initialRestaurant, date))
      ? []
      : [date];
  const createDrafts = useMutation({ mutationFn: useConvexMutation(api.services.createDrafts) });
  return (
    <Page
      back={<PlanningBackLink />}
      accent={initialRestaurant === null ? undefined : accentOf(initialRestaurant)}
      title={intl.formatMessage(title)}
    >
      <CreateDraftForm
        // A link to another day starts the form again.
        key={`${initialRestaurant ?? ""} ${search.date ?? ""}`}
        restaurants={restaurants}
        initialRestaurant={initialRestaurant}
        today={today}
        initialDates={initialDates}
        initialMonth={date !== undefined && date >= today ? date : undefined}
        isOpen={isOpen}
        onSubmit={async (drafts) => {
          try {
            await createDrafts.mutateAsync(drafts);
          } catch (error) {
            return draftRefusal(error);
          }
          const [first, ...others] = drafts.dates;
          if (first === undefined) return null;
          if (others.length === 0) {
            showToast(intl.formatMessage(created, { date: formatLongDate(first) }));
            void navigate({
              to: "/staff/$restaurant/$date",
              params: { restaurant: drafts.restaurant, date: first },
            });
            return null;
          }
          showToast(intl.formatMessage(createdSeveral, { count: drafts.dates.length }));
          const planning = planningTarget(view, first, today);
          // The filters and the view of the staff area are retained by its layout; the restaurant and the date
          // of this page are not the planning's.
          void navigate({ to: "/staff", search: planning.search, hash: planning.hash });
          return null;
        }}
      />
    </Page>
  );
}
