import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { parisDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { loadRestaurant, restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { isMenuService } from "@/features/services/services-query";
import { PagePending } from "@/features/shell/PagePending";
import { EditItemsDayForm } from "@/features/staff/EditItemsDayForm";
import { EditServiceForm } from "@/features/staff/EditServiceForm";
import { openDayRefusal } from "@/features/staff/open-day-errors";
import { pastServicesQuery } from "@/features/staff/past-services";
import { dayKicker, noService } from "@/features/staff/staff-messages";
import {
  isMenuStaffService,
  loadStaffService,
  staffServiceQuery,
} from "@/features/staff/staff-service-query";
import { DayBackLink } from "@/features/staff/StaffBackLink";
import { cancelAction } from "@/intl/common-messages";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

// Changes what a service offers, a draft or a published day. Its staff page is the way here and back.
export const Route = createFileRoute("/staff/$restaurant/$date/edit")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    const now = Date.now();
    const today = parisDate(now);
    await Promise.all([
      loadRestaurant(context.queryClient, params.restaurant),
      loadStaffService(context.queryClient, params.restaurant, params.date),
      context.queryClient.ensureQueryData(pastServicesQuery(today)),
    ]);
    return { today, now };
  },
  pendingComponent: PagePending,
  component: EditServicePage,
});

const title = defineMessage({
  id: "staff.edit.title",
  defaultMessage: "Modifier le service",
  description: "titre de la page où l'équipe modifie un service",
});
const saved = defineMessage({
  id: "staff.edit.success",
  defaultMessage: "Service enregistré.",
  description: "confirmation après la modification d'un service",
});
const cancelledService = defineMessage({
  id: "staff.edit.cancelled",
  defaultMessage: "Ce service est annulé : il ne peut plus être modifié.",
  description: "modifier un service : le service est annulé",
});

function EditServicePage() {
  const intl = useIntl();
  const { today, now } = Route.useLoaderData();
  const { restaurant: slug, date } = Route.useParams();
  const navigate = Route.useNavigate();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const { data: past } = useSuspenseQuery(pastServicesQuery(today));
  const pastServices = past
    .filter(isMenuService)
    .filter((candidate) => candidate.restaurant === slug)
    .toReversed();
  const updateMenu = useMutation({ mutationFn: useConvexMutation(api.services.updateMenu) });
  const updateItemsDay = useMutation({
    mutationFn: useConvexMutation(api.services.updateItemsDay),
  });
  const done = () => {
    showToast(intl.formatMessage(saved));
    void navigate({ to: "/staff/$restaurant/$date", params: { restaurant: slug, date } });
  };
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const back = (
    <div className={styles["actions"]}>
      <ButtonLink to="/staff/$restaurant/$date" params={{ restaurant: slug, date }}>
        {intl.formatMessage(cancelAction)}
      </ButtonLink>
    </div>
  );
  return (
    <Page
      back={<DayBackLink restaurant={slug} date={date} />}
      accent={accentOf(slug)}
      kicker={intl.formatMessage(dayKicker, {
        restaurant: restaurant === undefined ? slug : restaurant.name,
        date: formatLongDate(date),
      })}
      title={intl.formatMessage(title)}
    >
      {service === null || service.status === "cancelled" ? (
        <>
          <Note tone="warning">
            {intl.formatMessage(service === null ? noService : cancelledService)}
          </Note>
          {back}
        </>
      ) : (
        <>
          {isMenuStaffService(service) ? (
            <EditServiceForm
              service={service}
              pastServices={pastServices}
              today={today}
              now={now}
              onSubmit={async (change) => {
                try {
                  await updateMenu.mutateAsync({ serviceId: service.id, ...change });
                } catch (error) {
                  return openDayRefusal(error);
                }
                done();
                return null;
              }}
            />
          ) : (
            <EditItemsDayForm
              service={service}
              today={today}
              now={now}
              onSubmit={async (change) => {
                try {
                  await updateItemsDay.mutateAsync({ serviceId: service.id, ...change });
                } catch (error) {
                  return openDayRefusal(error);
                }
                done();
                return null;
              }}
            />
          )}
          {back}
        </>
      )}
    </Page>
  );
}
