import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { accentOf } from "@/features/restaurants/accent";
import { loadRestaurant, restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { staffBookingRefusal } from "@/features/staff/staff-booking-errors";
import { bookingOf, personOf } from "@/features/staff/staff-booking-rules";
import { dayKicker, noService, notForTakeaway } from "@/features/staff/staff-messages";
import {
  isMenuStaffService,
  loadStaffService,
  staffServiceQuery,
} from "@/features/staff/staff-service-query";
import { StaffBookingForm } from "@/features/staff/StaffBookingForm";
import { cancelAction } from "@/intl/common-messages";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

// A booking typed by staff for someone else, in the dining room or on the phone. The staff page of the day is the
// way here and back.
export const Route = createFileRoute("/staff/$restaurant/$date/add")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    await Promise.all([
      loadRestaurant(context.queryClient, params.restaurant),
      loadStaffService(context.queryClient, params.restaurant, params.date),
    ]);
  },
  pendingComponent: PagePending,
  component: AddBookingPage,
});

const title = defineMessage({
  id: "staff.addBooking.title",
  defaultMessage: "Ajouter une réservation",
  description: "titre de la page où l'équipe saisit une réservation pour quelqu'un",
});
const submit = defineMessage({
  id: "staff.addBooking.submit",
  defaultMessage: "Ajouter la réservation",
  description: "bouton d'envoi d'une réservation saisie par l'équipe",
});
const added = defineMessage<{ name: string }>({
  id: "staff.addBooking.success",
  defaultMessage: "Réservation ajoutée pour {name}.",
  description: "confirmation après une réservation saisie par l'équipe",
});
const cancelledService = defineMessage({
  id: "staff.addBooking.cancelled",
  defaultMessage: "Ce service est annulé : il ne prend plus de réservation.",
  description: "ajouter une réservation : le service est annulé",
});

function AddBookingPage() {
  const intl = useIntl();
  const { restaurant: slug, date } = Route.useParams();
  const navigate = Route.useNavigate();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const add = useMutation({ mutationFn: useConvexMutation(api.staffBookings.add) });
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
      accent={accentOf(slug)}
      kicker={intl.formatMessage(dayKicker, {
        restaurant: restaurant === undefined ? slug : restaurant.name,
        date: formatLongDate(date),
      })}
      title={intl.formatMessage(title)}
    >
      {service === null || service.status === "cancelled" || !isMenuStaffService(service) ? (
        <Note tone="warning">
          {intl.formatMessage(
            service === null
              ? noService
              : service.status === "cancelled"
                ? cancelledService
                : notForTakeaway,
          )}
        </Note>
      ) : (
        <StaffBookingForm
          service={service}
          booking={null}
          submitLabel={intl.formatMessage(submit)}
          onSubmit={async (values) => {
            try {
              await add.mutateAsync({
                serviceId: service.id,
                for: personOf(values),
                ...bookingOf(values),
              });
            } catch (error) {
              return staffBookingRefusal(intl, error);
            }
            const name = values.account === null ? values.name.trim() : values.account.name;
            showToast(intl.formatMessage(added, { name }));
            void navigate({ to: "/staff/$restaurant/$date", params: { restaurant: slug, date } });
            return null;
          }}
        />
      )}
      {back}
    </Page>
  );
}
