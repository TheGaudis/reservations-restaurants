import { useId, type ReactNode } from "react";
import { defineMessage, useIntl } from "react-intl";

import { remaining } from "@/domain/capacity";
import { NOBODY } from "@/features/booking/booking-rules";
import { SeatCounters } from "@/features/booking/SeatCounters";
import { AccountCard, PersonFields } from "@/features/staff/PersonFields";
import type { StaffBookingRefusal } from "@/features/staff/staff-booking-errors";
import {
  staffBookingProblems,
  type PersonKind,
  type StaffBookingValues,
} from "@/features/staff/staff-booking-rules";
import type { StaffBooking, MenuStaffService } from "@/features/staff/staff-service-query";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/StaffBookingForm.module.css";

const SEATS = { students: "students", staff: "staff", externals: "externals" } as const;

const peopleLegend = defineMessage<{ max: number }>({
  id: "staff.booking.seats.legend",
  defaultMessage: "Nombre de personnes ({max, number} au maximum)",
  description:
    "réservation saisie par l'équipe : légende des compteurs ; {max} : places que la réservation peut occuper",
});
const observationLabel = defineMessage({
  id: "staff.booking.observation.label",
  defaultMessage: "Remarque (facultatif)",
  description: "réservation saisie par l'équipe : libellé de l'observation",
});
const observationPlaceholder = defineMessage({
  id: "staff.booking.observation.placeholder",
  defaultMessage: "Ex. table partagée, allergie…",
  description: "réservation saisie par l'équipe : exemple du champ observation",
});

function emptyCount(value: number): number | null {
  // A counter at 0 starts empty.
  return value === 0 ? null : value;
}

function defaultValuesOf(booking: StaffBooking | null): StaffBookingValues {
  if (booking === null) {
    return {
      name: "",
      className: "",
      account: null,
      students: null,
      staff: null,
      externals: null,
      observation: "",
    };
  }
  return {
    name: booking.name ?? "",
    className: booking.className ?? "",
    account: null,
    students: emptyCount(booking.guests.students),
    staff: emptyCount(booking.guests.staff),
    externals: emptyCount(booking.guests.externals),
    observation: booking.observation,
  };
}

/** Who the form is about, from the booking it edits (`null`: a new one). */
function personKindOf(booking: StaffBooking | null): PersonKind {
  if (booking === null) return "new";
  return booking.accountId === null ? "typed" : "account";
}

interface StaffBookingFormProps {
  /** The service as staff see it: its prices, its seats and those already booked. */
  service: MenuStaffService;
  /** The booking to change; `null` to add one. */
  booking: StaffBooking | null;
  /** Sends the values; resolves to the refusal, or to `null` once saved. */
  onSubmit: (values: StaffBookingValues) => Promise<StaffBookingRefusal | null>;
  /** The submit button's label. */
  submitLabel: ReactNode;
}

/**
 * A booking staff write for someone else: a typed name, or an account found by that same name; then the people
 * and a remark. A booking being changed keeps its person: its typed name can be corrected, an account's cannot.
 */
export function StaffBookingForm({
  service,
  booking,
  onSubmit,
  submitLabel,
}: StaffBookingFormProps) {
  const intl = useIntl();
  const errorId = useId();
  const kind = personKindOf(booking);
  // Its own seats come on top of those left.
  const max =
    remaining(service.detail.capacity, service.totals.seats) +
    (booking?.status === "active" ? booking.seats : 0);
  const form = useAppForm({
    defaultValues: defaultValuesOf(booking),
    validators: {
      onDynamic: ({ value }: { value: StaffBookingValues }) =>
        staffBookingProblems(intl, value, max, kind),
    },
    onSubmit: async ({ value, formApi }) => {
      const refusal = await onSubmit(value);
      if (refusal === null) return;
      if (refusal.field === "guests") {
        setServerErrors(formApi, {
          students: refusal.message,
          staff: refusal.message,
          externals: refusal.message,
        });
      } else if (refusal.field === null || refusal.field === "account") {
        setFormError(formApi, refusal.message);
      } else {
        setServerErrors(formApi, { [refusal.field]: refusal.message });
      }
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      {booking !== null && booking.accountId !== null ? (
        <AccountCard name={booking.name} className={booking.className} />
      ) : (
        <PersonFields
          form={form}
          fields={{ name: "name", className: "className", account: "account" }}
          kind={kind}
        />
      )}
      <SeatCounters
        form={form}
        fields={SEATS}
        legend={intl.formatMessage(peopleLegend, { max })}
        max={max}
        base={NOBODY}
        prices={service.detail.prices}
        errorId={errorId}
      />
      <form.AppField name="observation">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="done"
            label={intl.formatMessage(observationLabel)}
            placeholder={intl.formatMessage(observationPlaceholder)}
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <form.SubmitButton>{submitLabel}</form.SubmitButton>
    </Form>
  );
}
