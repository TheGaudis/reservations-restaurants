import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import type { AnyFormApi } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { useId, useState, type ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl, type IntlShape } from "react-intl";

import { remaining } from "@/domain/capacity";
import type { IsoDate } from "@/domain/paris";
import { menuTotal, seatCount, type Guests } from "@/domain/pricing";
import { bookingErrorField, bookingErrorMessage } from "@/features/booking/booking-errors";
import {
  bookingProblems,
  guestsOf,
  NOBODY,
  type BookingValues,
} from "@/features/booking/booking-rules";
import {
  bookingBlockState,
  isChangeable,
  type BookingBlockState,
} from "@/features/booking/booking-state";
import { BookingDetails } from "@/features/booking/BookingDetails";
import type { MyMenuBooking } from "@/features/booking/bookings-query";
import { ChangeLine } from "@/features/booking/ChangeLine";
import { SeatCounters } from "@/features/booking/SeatCounters";
import type { MenuService } from "@/features/services/services-query";
import type { Me, Tier } from "@/features/session/me";
import {
  nameLabel,
  profileProblems,
  profileRefusal,
  tierLegend,
  tierOptions,
} from "@/features/session/profile-fields";
import { formatCents } from "@/intl/amounts";
import { cancelAction } from "@/intl/common-messages";
import { Button } from "@/ui/button/Button";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { ConfirmButton } from "@/ui/button/ConfirmButton";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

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
const cancelled = defineMessage({
  id: "booking.cancel.done",
  defaultMessage: "Réservation annulée.",
  description: "confirmation après l'annulation d'une réservation",
});
const cancelDetail = defineMessage({
  id: "booking.cancel.confirm",
  defaultMessage: "Confirmer l'annulation de ma réservation",
  description: "nom du bouton d'annulation d'une réservation une fois armé",
});
const profileFailed = defineMessage({
  id: "booking.profile.failed",
  defaultMessage:
    "Votre profil n'a pas pu être enregistré. Vérifiez votre connexion, puis réessayez.",
  description:
    "échec de l'enregistrement du nom ou du tarif demandés avant une première réservation",
});

interface BookingInput {
  serviceId: MenuService["id"];
  guests: Guests;
  observation: string;
}

interface MenuBookingProps {
  service: MenuService;
  /** `null` for a visitor. */
  me: Me | null;
  /** The account's active booking on the service. */
  booking: MyMenuBooking | undefined;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
}

/**
 * Booking on a `menu` service, on its page: sign in, book one's own seat at one's tier (guests and a remark on
 * demand), then the booking itself with edit and cancel; or why none of it is possible. The mutations live here,
 * so that a toast still follows when the part that sent them gives way to the next state.
 */
export function MenuBooking({ service, me, booking, today, now }: MenuBookingProps) {
  const intl = useIntl();
  const book = useMutation({
    mutationFn: useConvexMutation(api.bookings.book),
    onSuccess: () => {
      showToast(intl.formatMessage(booked));
    },
  });
  const update = useMutation({
    mutationFn: useConvexMutation(api.bookings.update),
    onSuccess: () => {
      showToast(intl.formatMessage(updated));
    },
  });
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.bookings.cancel),
    onSuccess: () => {
      showToast(intl.formatMessage(cancelled));
    },
    onError: (error) => {
      showToast(bookingErrorMessage(intl, error), "error");
    },
  });
  const updateProfile = useMutation({ mutationFn: useConvexMutation(api.users.updateProfile) });
  const role = me === null ? null : me.role;
  const state = bookingBlockState({
    service,
    booked: booking !== undefined,
    role,
    today,
    now,
  });
  switch (state) {
    case "signIn": {
      return <SignInToBook />;
    }
    case "book": {
      if (me === null) return null;
      if (me.name === "" || me.tier === null) {
        return <ProfileStep me={me} onSave={(profile) => updateProfile.mutateAsync(profile)} />;
      }
      return (
        <BookForm service={service} tier={me.tier} onBook={(input) => book.mutateAsync(input)} />
      );
    }
    case "booked": {
      if (me === null || booking === undefined) return null;
      return (
        <BookedView
          service={service}
          booking={booking}
          changeable={isChangeable(booking, me.role, today, now)}
          beforeCutoff={now < service.closesAt}
          onUpdate={(input) => update.mutateAsync(input)}
          cancelling={cancel.isPending}
          onCancel={() => {
            cancel.mutate({ serviceId: service.id });
          }}
        />
      );
    }
    default: {
      return <Unavailable state={state} />;
    }
  }
}

function SignInToBook() {
  // Path and search of this page, for the sign-in page to come back to.
  const here = useLocation({ select: (location) => location.href });
  return (
    <div className={styles["block"]}>
      <ButtonLink to="/sign-in" search={{ redirect: here }} variant="primary">
        <FormattedMessage
          id="booking.signIn"
          defaultMessage="Se connecter pour réserver"
          description="lien d'un visiteur vers la connexion, sur la page d'un service qui prend des réservations"
        />
      </ButtonLink>
    </div>
  );
}

/** Why nothing can be booked. */
type UnavailableState = Exclude<BookingBlockState, "signIn" | "book" | "booked">;

function Unavailable({ state }: { state: UnavailableState }) {
  return (
    <div className={styles["block"]}>
      <Note tone="warning">
        <UnavailableText state={state} />
      </Note>
    </div>
  );
}

function UnavailableText({ state }: { state: UnavailableState }): ReactNode {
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
        <FormattedMessage
          id="service.closed"
          defaultMessage="Les réservations en ligne sont closes pour ce jour. Pour réserver, adressez-vous à l'équipe du restaurant."
          description="page d'un service dont l'heure limite de réservation est passée"
        />
      );
    }
  }
}

interface ProfileStepProps {
  me: Me;
  onSave: (profile: { name: string; className: string; tier: Tier }) => Promise<unknown>;
}

/**
 * Before a first booking: the name and the tier the profile lacks, saved to the profile by their own button. The
 * booking button follows once the account has them.
 */
function ProfileStep({ me, onSave }: ProfileStepProps) {
  const intl = useIntl();
  const className = me.className ?? "";
  const form = useAppForm({
    defaultValues: { name: me.name, tier: me.tier },
    validators: {
      onDynamic: ({ value }) => {
        const fields = profileProblems(intl, { ...value, className });
        return Object.keys(fields).length === 0 ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      // Checked by the validator.
      if (value.tier === null) return;
      try {
        await onSave({ name: value.name.trim(), className, tier: value.tier });
      } catch (error) {
        const refused = profileRefusal(intl, error);
        if (refused?.field === "name") setServerErrors(formApi, { name: refused.message });
        else setFormError(formApi, intl.formatMessage(profileFailed));
      }
    },
  });
  return (
    <Form form={form} className={styles["block"]}>
      <p className={styles["intro"]}>
        <FormattedMessage
          id="booking.profile.intro"
          defaultMessage="Avant votre première réservation, complétez votre profil."
          description="page d'un service : invitation à donner son nom ou son tarif avant de réserver"
        />
      </p>
      {me.name === "" ? (
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              autoComplete="name"
              enterKeyHint="done"
              label={<FormattedMessage {...nameLabel} />}
            />
          )}
        </form.AppField>
      ) : null}
      {me.tier === null ? (
        <form.AppField name="tier">
          {(field) => (
            <field.SegmentedRadio
              legend={<FormattedMessage {...tierLegend} />}
              options={tierOptions}
            />
          )}
        </form.AppField>
      ) : null}
      <form.FormAlert />
      <div className={styles["actions"]}>
        <form.SubmitButton>
          <FormattedMessage
            id="booking.profile.submit"
            defaultMessage="Continuer"
            description="bouton qui enregistre le nom ou le tarif demandés avant une première réservation"
          />
        </form.SubmitButton>
      </div>
    </Form>
  );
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
      <div className={styles["actions"]}>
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
      </div>
    </Form>
  );
}

interface BookedViewProps {
  service: MenuService;
  booking: MyMenuBooking;
  /** The account can still edit or cancel it. */
  changeable: boolean;
  beforeCutoff: boolean;
  onUpdate: (input: BookingInput) => Promise<unknown>;
  cancelling: boolean;
  onCancel: () => void;
}

/** The confirmation and the view of the account's booking, with « Modifier » and cancel while it can change. */
function BookedView({
  service,
  booking,
  changeable,
  beforeCutoff,
  onUpdate,
  cancelling,
  onCancel,
}: BookedViewProps) {
  const intl = useIntl();
  const [editing, setEditing] = useState(false);
  return (
    <div className={styles["block"]}>
      <BookingDetails
        booking={booking}
        foot={
          <>
            <ChangeLine
              changeable={changeable}
              beforeCutoff={beforeCutoff}
              closesAt={service.closesAt}
            />
            {changeable ? null : (
              <>
                {" "}
                <FormattedMessage
                  id="booking.change.help"
                  defaultMessage="· Pour la modifier, adressez-vous à l'équipe du restaurant."
                  description="après « Ne peut plus être modifiée en ligne », sur la page du service"
                />
              </>
            )}
          </>
        }
      />
      {changeable && editing ? (
        <EditForm
          service={service}
          booking={booking}
          onSave={onUpdate}
          onClose={() => {
            setEditing(false);
          }}
        />
      ) : null}
      {changeable && !editing ? (
        <div className={styles["actions"]}>
          <Button
            onClick={() => {
              setEditing(true);
            }}
          >
            <FormattedMessage
              id="booking.edit"
              defaultMessage="Modifier"
              description="bouton qui ouvre la modification de sa réservation, sur la page du service"
            />
          </Button>
          <ConfirmButton
            detail={intl.formatMessage(cancelDetail)}
            busy={cancelling}
            onConfirm={onCancel}
          >
            <FormattedMessage
              id="booking.cancel.action"
              defaultMessage="Annuler ma réservation"
              description="bouton d'annulation de sa réservation, sur la page du service"
            />
          </ConfirmButton>
        </div>
      ) : null}
    </div>
  );
}

interface EditFormProps {
  service: MenuService;
  booking: MyMenuBooking;
  onSave: (input: BookingInput) => Promise<unknown>;
  onClose: () => void;
}

/** The three counters as the booking stores them, and its remark. */
function EditForm({ service, booking, onSave, onClose }: EditFormProps) {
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
        onClose();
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
      <div className={styles["actions"]}>
        <form.SubmitButton>
          <FormattedMessage
            id="booking.form.save"
            defaultMessage="Enregistrer"
            description="bouton d'envoi de la modification d'une réservation"
          />
        </form.SubmitButton>
        <Button variant="ghost" onClick={onClose}>
          <FormattedMessage {...cancelAction} />
        </Button>
      </div>
    </Form>
  );
}
