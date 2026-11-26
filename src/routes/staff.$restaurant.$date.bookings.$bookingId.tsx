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
import { bookingOf } from "@/features/staff/staff-booking-rules";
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

// Changes anyone's booking, after the cutoff too. Its row on the staff page of the day is the way here and back.
export const Route = createFileRoute("/staff/$restaurant/$date/bookings/$bookingId")({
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
  component: EditBookingPage,
});

const title = defineMessage({
  id: "staff.editBooking.title",
  defaultMessage: "Modifier une réservation",
  description: "titre de la page où l'équipe modifie la réservation de quelqu'un",
});
const submit = defineMessage({
  id: "staff.editBooking.submit",
  defaultMessage: "Enregistrer",
  description: "bouton d'envoi de la modification d'une réservation par l'équipe",
});
const saved = defineMessage({
  id: "staff.editBooking.success",
  defaultMessage: "Réservation modifiée.",
  description: "confirmation après la modification d'une réservation par l'équipe",
});
const gone = defineMessage({
  id: "staff.editBooking.gone",
  defaultMessage: "Cette réservation n'existe plus ou a été annulée.",
  description: "modifier une réservation : elle n'est pas, ou plus, active sur ce service",
});
const cancelledService = defineMessage({
  id: "staff.editBooking.cancelled",
  defaultMessage: "Ce service est annulé : ses réservations ne se modifient plus.",
  description: "modifier une réservation : le service est annulé",
});

function EditBookingPage() {
  const intl = useIntl();
  const { restaurant: slug, date, bookingId } = Route.useParams();
  const navigate = Route.useNavigate();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const update = useMutation({ mutationFn: useConvexMutation(api.staffBookings.update) });
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const booking =
    service === null || !isMenuStaffService(service)
      ? undefined
      : service.bookings.find(
          (candidate) => candidate.id === bookingId && candidate.status === "active",
        );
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
      {service === null ||
      service.status === "cancelled" ||
      !isMenuStaffService(service) ||
      booking === undefined ? (
        <Note tone="warning">
          {intl.formatMessage(
            service === null
              ? noService
              : service.status === "cancelled"
                ? cancelledService
                : isMenuStaffService(service)
                  ? gone
                  : notForTakeaway,
          )}
        </Note>
      ) : (
        <StaffBookingForm
          service={service}
          booking={booking}
          submitLabel={intl.formatMessage(submit)}
          onSubmit={async (values) => {
            try {
              await update.mutateAsync({
                bookingId: booking.id,
                ...bookingOf(values),
                ...(booking.accountId === null
                  ? { typed: { name: values.name.trim(), className: values.className.trim() } }
                  : {}),
              });
            } catch (error) {
              return staffBookingRefusal(intl, error);
            }
            showToast(intl.formatMessage(saved));
            void navigate({ to: "/staff/$restaurant/$date", params: { restaurant: slug, date } });
            return null;
          }}
        />
      )}
      {back}
    </Page>
  );
}
