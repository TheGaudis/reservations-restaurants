import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import type { AnyFormApi } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { useId, useState, type ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl, type IntlShape } from "react-intl";

import { remaining } from "@/domain/capacity";
import { menuTotal, seatCount, type Guests } from "@/domain/pricing";
import { bookingErrorField, bookingErrorMessage } from "@/features/booking/booking-errors";
import {
  bookingProblems,
  guestsOf,
  NOBODY,
  type BookingValues,
} from "@/features/booking/booking-rules";
import type { BookingBlockState } from "@/features/booking/booking-state";
import type { MyMenuBooking } from "@/features/booking/bookings-query";
import { ProfileStep } from "@/features/booking/ProfileStep";
import { SeatCounters } from "@/features/booking/SeatCounters";
import { bookingsClosedText } from "@/features/services/service-messages";
import type { MenuService } from "@/features/services/services-query";
import type { Me, Tier } from "@/features/session/me";
import { formatCents } from "@/intl/amounts";
import { formatParisDayTime } from "@/intl/dates";
import { Button } from "@/ui/button/Button";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/MenuBooking.module.css";

const SEATS = { students: "students", staff: "staff", externals: "externals" } as const;

const bookSubmit = defineMessage<{ seats: number; total: string }>({
  id: "booking.book.submit",
  defaultMessage: "Réserver {seats, plural, one {# place} other {# places}} · {total}",
  description:
    "bouton qui réserve sur la page d'un service, avec les places et le montant (« Réserver 1 place · 4,95 € »)",
});
const guestsLegend = defineMessage<{ max: number }>({
  id: "booking.guests.legend",
  defaultMessage: "Invités, en plus de vous ({max, number} au maximum)",
  description:
    "légende des compteurs d'invités d'une nouvelle réservation ; {max} : places libres en plus de celle du compte",
});
const peopleLegend = defineMessage<{ max: number }>({
  id: "booking.form.seats.legend",
  defaultMessage: "Nombre de personnes ({max, number} au maximum)",
  description:
    "légende des compteurs de la modification d'une réservation ; {max} : places que la réservation peut occuper",
});
const observationLabel = defineMessage({
  id: "booking.form.observation.label",
  defaultMessage: "Remarque (facultatif)",
  description: "libellé du champ observation d'une réservation",
});
const observationPlaceholder = defineMessage({
  id: "booking.form.observation.placeholder",
  defaultMessage: "Ex. table partagée, allergie…",
  description: "exemple du champ observation du formulaire de réservation",
});
const closedHelp = defineMessage({
  id: "service.closed",
  defaultMessage: "Pour réserver encore, adressez-vous à l'équipe du restaurant.",
  description:
    "après « Les réservations en ligne sont closes depuis le … », pour qui n'a pas réservé",
});

/** What booking and changing a booking send, without its service. */
interface BookingInput {
  serviceId: MenuService["id"];
  guests: Guests;
  observation: string;
}

interface MenuBookingProps {
  service: MenuService;
  /** `null` for a visitor. */
  me: Me | null;
  /** `bookingBlockState` for the account. */
  state: BookingBlockState;
  onBook: (input: BookingInput) => Promise<unknown>;
}

/**
 * The action of a `menu` service, under its card: sign in, or book one's own seat at one's tier (guests and a remark
 * on demand), or why none of it is possible. Once booked, nothing: the ticket above the card is the booking.
 */
export function MenuBooking({ service, me, state, onBook }: MenuBookingProps) {
  const updateProfile = useMutation({ mutationFn: useConvexMutation(api.users.updateProfile) });
  switch (state) {
    case "signIn": {
      return <SignInToBook />;
    }
    case "book": {
      if (me === null) return null;
      if (me.name === "" || me.tier === null) {
        return (
          <ProfileStep
            intro={
              <FormattedMessage
                id="booking.profile.intro"
                defaultMessage="Avant votre première réservation, complétez votre profil."
                description="page d'un service : invitation à donner son nom ou son tarif avant de réserver"
              />
            }
            me={me}
            onSave={(profile) => updateProfile.mutateAsync(profile)}
          />
        );
      }
      return <BookForm service={service} tier={me.tier} onBook={onBook} />;
    }
    case "booked": {
      return null;
    }
    default: {
      return (
        <div className={styles["block"]}>
          <Note tone="warning">
            <UnavailableText state={state} closesAt={service.closesAt} />
          </Note>
        </div>
      );
    }
  }
}

function SignInToBook() {
  // Path and search of this page, for the sign-in page to come back to.
  const here = useLocation({ select: (location) => location.href });
  return (
    <div className={styles["block"]}>
      <Actions>
        <ButtonLink to="/sign-in" search={{ redirect: here }} variant="primary">
          <FormattedMessage
            id="booking.signIn"
            defaultMessage="Se connecter pour réserver"
            description="lien d'un visiteur vers la connexion, sur la page d'un service qui prend des réservations"
          />
        </ButtonLink>
      </Actions>
      <p className={styles["aside"]}>
        <FormattedMessage
          id="booking.signIn.booked"
          defaultMessage="Déjà réservé ? Connectez-vous pour voir votre réservation."
          description="ligne discrète sous « Se connecter pour réserver », pour qui arrive d'un e-mail de sa réservation"
        />
      </p>
    </div>
  );
}

/** Why nothing can be booked. */
type UnavailableState = Exclude<BookingBlockState, "signIn" | "book" | "booked">;

function UnavailableText({
  state,
  closesAt,
}: {
  state: UnavailableState;
  closesAt: number;
}): ReactNode {
  const intl = useIntl();
  switch (state) {
    case "cancelled": {
      return (
        <FormattedMessage
          id="service.cancelled"
          defaultMessage="Ce service est annulé."
          description="page d'un service annulé par l'équipe"
        />
      );
    }
    case "past": {
      return (
        <FormattedMessage
          id="service.past"
          defaultMessage="Ce service est passé."
          description="page d'un service d'un jour passé"
        />
      );
    }
    case "full": {
      return (
        <FormattedMessage
          id="service.full"
          defaultMessage="Ce service est complet."
          description="page d'un service sans place libre, pour qui n'y a pas réservé"
        />
      );
    }
    case "closed": {
      return (
        <>
          {intl.formatMessage(bookingsClosedText, { cutoff: formatParisDayTime(closesAt) })}{" "}
          {intl.formatMessage(closedHelp)}
        </>
      );
    }
  }
}

function emptyCount(value: number): number | null {
  // A counter at 0 starts empty.
  return value === 0 ? null : value;
}

/** Shows what the backend refused under the field it concerns, or for the whole form. */
function reportRefusal(intl: IntlShape, formApi: AnyFormApi, error: unknown) {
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

/** « Réserver 3 places · 20,95 € »: a string, so that the subscription renders only when the text changes. */
function submitLabel(intl: IntlShape, guests: Guests, service: MenuService): string {
  return intl.formatMessage(bookSubmit, {
    seats: seatCount(guests),
    total: formatCents(menuTotal(guests, service.detail.prices)),
  });
}

interface BookFormProps {
  service: MenuService;
  tier: Tier;
  onBook: (input: BookingInput) => Promise<unknown>;
}

/** One seat at the account's tier in one tap; guests and a remark once « Ajouter… » is opened. */
function BookForm({ service, tier, onBook }: BookFormProps) {
  const intl = useIntl();
  const errorId = useId();
  const [extras, setExtras] = useState(false);
  const { detail } = service;
  const own: Guests = { ...NOBODY, [tier === "student" ? "students" : "staff"]: 1 };
  const left = remaining(detail.capacity, detail.seatsBooked);
  const defaultValues: BookingValues = {
    students: null,
    staff: null,
    externals: null,
    observation: "",
  };
  const form = useAppForm({
    defaultValues,
    validators: {
      onDynamic: ({ value }: { value: BookingValues }) => bookingProblems(intl, value, left, own),
    },
    onSubmit: async ({ value, formApi }) => {
      try {
        await onBook({
          serviceId: service.id,
          guests: guestsOf(value, own),
          observation: value.observation.trim(),
        });
      } catch (error) {
        reportRefusal(intl, formApi, error);
      }
    },
  });
  return (
    <Form form={form} className={styles["block"]}>
      {extras ? (
        <>
          <SeatCounters
            form={form}
            fields={SEATS}
            legend={intl.formatMessage(guestsLegend, { max: left - 1 })}
            max={left - 1}
            base={own}
            prices={detail.prices}
            errorId={errorId}
          />
          <form.AppField name="observation">
            {(field) => (
              <field.TextField
                autoComplete="off"
                enterKeyHint="send"
                label={<FormattedMessage {...observationLabel} />}
                placeholder={intl.formatMessage(observationPlaceholder)}
              />
            )}
          </form.AppField>
        </>
      ) : null}
      <form.FormAlert />
      <Actions>
        <form.Subscribe
          selector={(state) => submitLabel(intl, guestsOf(state.values, own), service)}
        >
          {(label) => <form.SubmitButton>{label}</form.SubmitButton>}
        </form.Subscribe>
        {extras ? null : (
          <Button
            variant="ghost"
            onClick={() => {
              setExtras(true);
            }}
          >
            <FormattedMessage
              id="booking.extras.open"
              defaultMessage="Ajouter des invités ou une remarque"
              description="bouton qui montre les compteurs d'invités et le champ remarque, sous « Réserver »"
            />
          </Button>
        )}
      </Actions>
    </Form>
  );
}

interface EditFormProps {
  service: MenuService;
  booking: MyMenuBooking;
  onSave: (input: BookingInput) => Promise<unknown>;
  /** Beside « Enregistrer »: the way out without saving, a link since the form has its own address. */
  dismiss: ReactNode;
}

/** The change of a booking, in its ticket: the three counters as the booking stores them, and its remark. */
export function EditForm({ service, booking, onSave, dismiss }: EditFormProps) {
  const intl = useIntl();
  const errorId = useId();
  const { detail } = service;
  const { guests } = booking.detail;
  // Its own seats come on top of those left.
  const max = remaining(detail.capacity, detail.seatsBooked) + booking.detail.seats;
  const defaultValues: BookingValues = {
    students: emptyCount(guests.students),
    staff: emptyCount(guests.staff),
    externals: emptyCount(guests.externals),
    observation: booking.observation,
  };
  const form = useAppForm({
    defaultValues,
    validators: {
      onDynamic: ({ value }: { value: BookingValues }) => bookingProblems(intl, value, max),
    },
    onSubmit: async ({ value, formApi }) => {
      try {
        await onSave({
          serviceId: service.id,
          guests: guestsOf(value),
          observation: value.observation.trim(),
        });
      } catch (error) {
        reportRefusal(intl, formApi, error);
      }
    },
  });
  return (
    <Form form={form} className={styles["edit"]}>
      <SeatCounters
        form={form}
        fields={SEATS}
        legend={intl.formatMessage(peopleLegend, { max })}
        max={max}
        base={NOBODY}
        prices={detail.prices}
        errorId={errorId}
      />
      <form.AppField name="observation">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="done"
            label={<FormattedMessage {...observationLabel} />}
            placeholder={intl.formatMessage(observationPlaceholder)}
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <Actions>
        <form.SubmitButton>
          <FormattedMessage
            id="booking.form.save"
            defaultMessage="Enregistrer"
            description="bouton d'envoi de la modification d'une réservation"
          />
        </form.SubmitButton>
        {dismiss}
      </Actions>
    </Form>
  );
}
