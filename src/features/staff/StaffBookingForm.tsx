import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useId, type ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { remaining } from "@/domain/capacity";
import { NOBODY } from "@/features/booking/booking-rules";
import { SeatCounters } from "@/features/booking/SeatCounters";
import type { StaffBookingRefusal } from "@/features/staff/staff-booking-errors";
import {
  staffBookingProblems,
  type Account,
  type PersonKind,
  type StaffBookingValues,
} from "@/features/staff/staff-booking-rules";
import {
  accountSearchQuery,
  type StaffBooking,
  type MenuStaffService,
} from "@/features/staff/staff-service-query";
import { Button } from "@/ui/button/Button";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/StaffBookingForm.module.css";

const SEATS = { students: "students", staff: "staff", externals: "externals" } as const;

/** The search starts at two characters, as `staffBookings.searchAccounts` does. */
const SEARCH_MIN_LENGTH = 2;

const peopleLegend = defineMessage<{ max: number }>({
  id: "staff.booking.seats.legend",
  defaultMessage: "Nombre de personnes ({max, number} au maximum)",
  description:
    "réservation saisie par l'équipe : légende des compteurs ; {max} : places que la réservation peut occuper",
});
const nameLabel = defineMessage({
  id: "staff.booking.name.label",
  defaultMessage: "Nom et prénom",
  description: "réservation saisie par l'équipe : libellé du nom de la personne",
});
const nameHelp = defineMessage({
  id: "staff.booking.name.help",
  defaultMessage: "Les comptes dont le nom ou l'adresse correspond s'affichent dessous.",
  description:
    "réservation saisie par l'équipe : aide sous le nom, qui sert aussi à chercher un compte",
});
const classLabel = defineMessage({
  id: "staff.booking.className.label",
  defaultMessage: "Classe ou service (facultatif)",
  description: "réservation saisie par l'équipe : libellé de la classe de la personne",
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
const accountsLabel = defineMessage({
  id: "staff.booking.accounts.label",
  defaultMessage: "Comptes correspondants",
  description: "réservation saisie par l'équipe : nom de la liste des comptes trouvés",
});
const pickAccount = defineMessage<{ name: string }>({
  id: "staff.booking.accounts.pick",
  defaultMessage: "Réserver pour le compte de {name}",
  description: "réservation saisie par l'équipe : nom accessible du bouton qui choisit un compte",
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
        <form.Subscribe selector={(state) => state.values.account}>
          {(account) =>
            account === null ? (
              <>
                <form.AppField name="name">
                  {(field) => (
                    <field.TextField
                      autoComplete="off"
                      enterKeyHint="next"
                      label={intl.formatMessage(nameLabel)}
                      description={kind === "new" ? intl.formatMessage(nameHelp) : undefined}
                    />
                  )}
                </form.AppField>
                {kind === "new" ? (
                  <form.Subscribe selector={(state) => state.values.name.trim()}>
                    {(text) => (
                      <AccountResults
                        text={text}
                        onPick={(picked) => {
                          form.setFieldValue("account", picked);
                        }}
                      />
                    )}
                  </form.Subscribe>
                ) : null}
                <form.AppField name="className">
                  {(field) => (
                    <field.TextField
                      autoComplete="off"
                      enterKeyHint="next"
                      label={intl.formatMessage(classLabel)}
                    />
                  )}
                </form.AppField>
              </>
            ) : (
              <AccountCard
                name={account.name}
                className={account.className}
                email={account.email}
                onChange={() => {
                  form.setFieldValue("account", null);
                }}
              />
            )
          }
        </form.Subscribe>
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

interface AccountResultsProps {
  /** What was typed in the name field. */
  text: string;
  onPick: (account: Account) => void;
}

/** The accounts matching the typed name, each a button that attaches the booking to it. Nothing until two characters. */
function AccountResults({ text, onPick }: AccountResultsProps) {
  const intl = useIntl();
  const { data: accounts = [] } = useQuery({
    ...accountSearchQuery(text),
    enabled: text.length >= SEARCH_MIN_LENGTH,
    placeholderData: keepPreviousData,
  });
  if (text.length < SEARCH_MIN_LENGTH || accounts.length === 0) return null;
  return (
    <section className={styles["results"]} aria-label={intl.formatMessage(accountsLabel)}>
      <p className={styles["hint"]}>
        <FormattedMessage
          id="staff.booking.accounts.intro"
          defaultMessage="Ou réservez pour un compte : la personne verra la réservation et pourra la modifier."
          description="réservation saisie par l'équipe : phrase au-dessus des comptes trouvés"
        />
      </p>
      <ul className={styles["list"]}>
        {accounts.map((account) => (
          <li key={account.id}>
            <Button
              className={styles["pick"]}
              aria-label={intl.formatMessage(pickAccount, { name: account.name })}
              onClick={() => {
                onPick(account);
              }}
            >
              <AccountText {...account} />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface AccountTextProps {
  name: string | null;
  className: string | null;
  email?: string | undefined;
}

function AccountText({ name, className, email }: AccountTextProps) {
  return (
    <span className={styles["account"]}>
      <span className={styles["name"]}>
        {name ?? (
          <FormattedMessage
            id="staff.booking.account.removed"
            defaultMessage="Compte supprimé"
            description="réservation modifiée par l'équipe : à la place du nom, quand le compte n'existe plus"
          />
        )}
      </span>
      {className === null ? null : <span className={styles["detail"]}>{className}</span>}
      {email === undefined ? null : <span className={styles["detail"]}>{email}</span>}
    </span>
  );
}

interface AccountCardProps extends AccountTextProps {
  /** Goes back to the typed name: only while adding. */
  onChange?: (() => void) | undefined;
}

/** The account the booking is for, whose name the form does not change. */
function AccountCard({ onChange, ...account }: AccountCardProps) {
  return (
    <div className={styles["card"]}>
      <p className={styles["kicker"]}>
        <FormattedMessage
          id="staff.booking.account.kicker"
          defaultMessage="Pour le compte de"
          description="réservation saisie par l'équipe : surtitre du compte de la personne"
        />
      </p>
      <AccountText {...account} />
      <p className={styles["hint"]}>
        <FormattedMessage
          id="staff.booking.account.help"
          defaultMessage="La personne voit cette réservation dans son compte et peut la modifier jusqu'à l'heure limite."
          description="réservation d'un compte saisie par l'équipe : ce que la personne en voit"
        />
      </p>
      {onChange === undefined ? null : (
        <Button size="small" className={styles["change"]} onClick={onChange}>
          <FormattedMessage
            id="staff.booking.account.change"
            defaultMessage="Saisir un nom à la place"
            description="réservation saisie par l'équipe : bouton qui retire le compte choisi"
          />
        </Button>
      )}
    </div>
  );
}
