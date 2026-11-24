import { useId, type ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { Guests, MenuPrices } from "@/domain/pricing";
import { bookingErrorField, bookingErrorMessage } from "@/features/booking/booking-errors";
import { bookingProblems, guestsOf, type BookingValues } from "@/features/booking/booking-rules";
import { SeatCounters } from "@/features/booking/SeatCounters";
import { showToast } from "@/ui/feedback/toast";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/booking/BookingForm.module.css";

const SEATS = { students: "students", staff: "staff", externals: "externals" } as const;

const booked = defineMessage({
  id: "booking.form.booked",
  defaultMessage: "Réservation enregistrée.",
  description: "confirmation après une réservation",
});
const updated = defineMessage({
  id: "booking.form.updated",
  defaultMessage: "Réservation modifiée.",
  description: "confirmation après la modification d'une réservation",
});
const splitHelp = defineMessage<{ seats: number }>({
  id: "booking.form.seats.splitHelp",
  defaultMessage:
    "Réservation enregistrée avant les tarifs : indiquez la répartition de {seats, plural, one {son # couvert} other {ses # couverts}}.",
  description:
    "aide des compteurs à la modification d'une réservation qui n'a que son nombre de couverts",
});
const observationPlaceholder = defineMessage({
  id: "booking.form.observation.placeholder",
  defaultMessage: "Ex. table partagée, allergie…",
  description: "exemple du champ observation du formulaire de réservation",
});

/** What the form shows of the booking it edits. */
interface EditedBooking {
  seats: number;
  /** `null`: imported before the prices, with its number of seats only. */
  guests: Guests | null;
  observation: string;
}

export interface BookingInput {
  guests: Guests;
  observation: string;
}

interface BookingFormProps {
  /** Prices of the service; `null` for a service imported without prices. */
  prices: MenuPrices | null;
  /** Seats this booking may hold: those left that day, plus its own when it is edited. Live. */
  max: number;
  /** The booking to edit; `null` for a new one. */
  booking: EditedBooking | null;
  /** Books or saves; rejects with what the mutation threw. */
  onSubmit: (input: BookingInput) => Promise<unknown>;
  /** Next to the submit button: the way back to the service. */
  secondaryAction?: ReactNode;
}

function initialValues(booking: EditedBooking | null): BookingValues {
  const guests = booking?.guests ?? null;
  // A counter at 0 starts empty, as on a new booking.
  const count = (value: number | undefined) => (value === undefined || value === 0 ? null : value);
  return {
    students: count(guests?.students),
    staff: count(guests?.staff),
    externals: count(guests?.externals),
    observation: booking?.observation ?? "",
  };
}

/** People and observation of a booking on a `menu` service, new or edited. */
export function BookingForm({ prices, max, booking, onSubmit, secondaryAction }: BookingFormProps) {
  const intl = useIntl();
  const errorId = useId();
  const form = useAppForm({
    defaultValues: initialValues(booking),
    validators: {
      onDynamic: ({ value }: { value: BookingValues }) => bookingProblems(intl, value, max),
    },
    onSubmit: async ({ value, formApi }) => {
      try {
        await onSubmit({ guests: guestsOf(value), observation: value.observation.trim() });
        showToast(intl.formatMessage(booking === null ? booked : updated));
      } catch (error) {
        const message = bookingErrorMessage(intl, error);
        const field = bookingErrorField(error);
        if (field === "guests") {
          setServerErrors(formApi, { students: message, staff: message, externals: message });
        } else if (field === "observation") {
          setServerErrors(formApi, { observation: message });
        } else {
          setFormError(formApi, message);
        }
      }
    },
  });
  const needsSplit = booking !== null && booking.guests === null;
  return (
    <Form form={form} className={styles["form"]}>
      <SeatCounters
        form={form}
        fields={SEATS}
        max={max}
        prices={prices}
        errorId={errorId}
        help={needsSplit ? intl.formatMessage(splitHelp, { seats: booking.seats }) : ""}
      />
      <form.AppField name="observation">
        {(field) => (
          <field.TextField
            label={
              <FormattedMessage
                id="booking.form.observation.label"
                defaultMessage="Observation (optionnel)"
                description="libellé du champ observation du formulaire de réservation"
              />
            }
            placeholder={intl.formatMessage(observationPlaceholder)}
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <div className={styles["actions"]}>
        <form.SubmitButton>
          {booking === null ? (
            <FormattedMessage
              id="booking.form.submit"
              defaultMessage="Confirmer la réservation"
              description="bouton d'envoi d'une nouvelle réservation"
            />
          ) : (
            <FormattedMessage
              id="booking.form.save"
              defaultMessage="Enregistrer"
              description="bouton d'envoi de la modification d'une réservation"
            />
          )}
        </form.SubmitButton>
        {secondaryAction}
      </div>
    </Form>
  );
}
