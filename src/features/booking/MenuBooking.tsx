import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { remaining } from "@/domain/capacity";
import { bookingErrorMessage } from "@/features/booking/booking-errors";
import { backToService } from "@/features/booking/booking-messages";
import { BookingForm } from "@/features/booking/BookingForm";
import { BookingIdentity } from "@/features/booking/BookingIdentity";
import type { MyBooking } from "@/features/booking/bookings-query";
import type { Service } from "@/features/services/services-query";
import type { Me } from "@/features/session/me";
import { cancelAction } from "@/intl/common-messages";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { ConfirmButton } from "@/ui/button/ConfirmButton";
import { showToast } from "@/ui/feedback/toast";

import styles from "@/features/booking/MenuBooking.module.css";

const cancelDetail = defineMessage({
  id: "booking.cancel.confirm",
  defaultMessage: "Confirmer l'annulation de ma réservation",
  description: "nom du bouton d'annulation d'une réservation une fois armé",
});
const cancelled = defineMessage({
  id: "booking.cancel.done",
  defaultMessage: "Réservation annulée.",
  description: "confirmation après l'annulation d'une réservation",
});

interface MenuBookingProps {
  service: Service;
  detail: Extract<Service["detail"], { mode: "menu" }>;
  /** The account's active booking on the service, which the form then edits. */
  booking: MyBooking | undefined;
  me: Me;
  /**
   * Told `true` when a cancellation is sent and `false` if it is refused. The live query drops the booking a
   * moment before the navigation lands: the page keeps showing it meanwhile.
   */
  onCancelling: (cancelling: boolean) => void;
}

/**
 * Books on a `menu` service, or edits and cancels the account's booking on it, then goes back to the service page.
 * The service is live: the seats the form allows follow the bookings of others.
 */
export function MenuBooking({ service, detail, booking, me, onCancelling }: MenuBookingProps) {
  const intl = useIntl();
  const navigate = useNavigate();
  const params = { restaurant: service.restaurant, date: service.date };
  const toService = () => navigate({ to: "/$restaurant/$date", params });
  const book = useMutation({
    mutationFn: useConvexMutation(api.bookings.book),
    onSuccess: toService,
  });
  const update = useMutation({
    mutationFn: useConvexMutation(api.bookings.update),
    onSuccess: toService,
  });
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.bookings.cancel),
    onSuccess: () => {
      showToast(intl.formatMessage(cancelled));
      return toService();
    },
    onError: (error) => {
      onCancelling(false);
      showToast(bookingErrorMessage(intl, error), "error");
    },
  });
  const ownSeats = booking?.detail.mode === "menu" ? booking.detail.seats : 0;
  const edited =
    booking?.detail.mode === "menu"
      ? {
          seats: booking.detail.seats,
          guests: booking.detail.guests,
          observation: booking.observation,
        }
      : null;
  return (
    <>
      <BookingIdentity me={me} />
      <BookingForm
        prices={detail.prices}
        max={remaining(detail.capacity, detail.seatsBooked) + ownSeats}
        booking={edited}
        onSubmit={(input) =>
          (edited === null ? book : update).mutateAsync({ serviceId: service.id, ...input })
        }
        secondaryAction={
          <ButtonLink to="/$restaurant/$date" params={params} variant="ghost">
            {edited === null ? (
              <FormattedMessage {...cancelAction} />
            ) : (
              <FormattedMessage {...backToService} />
            )}
          </ButtonLink>
        }
      />
      {edited === null ? null : (
        <div className={styles["cancel"]}>
          <ConfirmButton
            detail={intl.formatMessage(cancelDetail)}
            busy={cancel.isPending}
            onConfirm={() => {
              onCancelling(true);
              cancel.mutate({ serviceId: service.id });
            }}
          >
            <FormattedMessage
              id="booking.cancel.action"
              defaultMessage="Annuler ma réservation"
              description="bouton d'annulation de sa réservation, sur la page de réservation"
            />
          </ConfirmButton>
        </div>
      )}
    </>
  );
}
