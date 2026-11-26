import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { cutoffParts } from "@/domain/cutoff";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { MenuServiceFields } from "@/features/staff/MenuServiceFields";
import {
  editRefusalMessage,
  openDayRefusalField,
  type OpenDayRefusal,
} from "@/features/staff/open-day-errors";
import {
  editServiceProblems,
  menuInput,
  priceInputs,
  type MenuFieldValues,
  type MenuInput,
} from "@/features/staff/open-day-rules";
import type { MenuStaffService } from "@/features/staff/staff-service-query";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/OpenMenuForm.module.css";

const MENU_FIELDS = {
  menu: "menu",
  theme: "theme",
  note: "note",
  capacity: "capacity",
  cutoffDate: "cutoffDate",
  cutoffTime: "cutoffTime",
  prices: "prices",
} as const;

const bookedHelp = defineMessage<{ booked: number }>({
  id: "staff.edit.capacity.help",
  defaultMessage:
    "{booked, plural, one {# couvert déjà réservé} other {# couverts déjà réservés}}.",
  description: "modifier un service : aide sous la capacité quand des couverts sont réservés",
});

/** The fields of the form, as the service stands. */
function valuesOf(service: MenuStaffService): MenuFieldValues {
  const cutoff = cutoffParts(service.closesAt);
  return {
    menu: service.detail.menu,
    theme: service.theme,
    note: service.note,
    capacity: service.detail.capacity,
    cutoffDate: cutoff.day,
    cutoffTime: cutoff.time,
    prices: priceInputs(service.detail.prices),
  };
}

interface EditServiceFormProps {
  /** An open service, as staff see it: its bookings tell how low the seats may go and whether prices may change. */
  service: MenuStaffService;
  /** Today in Paris. */
  today: IsoDate;
  /** The instant the page was loaded at: a cutoff before it is already past. */
  now: number;
  /** Saves the change; resolves to the refusal, or to `null` once saved. */
  onSubmit: (change: MenuInput) => Promise<OpenDayRefusal | null>;
}

/**
 * Changes what a `menu` service offers. Its day stays. The seats cannot go below those booked; the prices are shown
 * without fields once a booking exists, since its amount was computed with them.
 */
export function EditServiceForm({ service, today, now, onSubmit }: EditServiceFormProps) {
  const intl = useIntl();
  const booked = service.totals.seats;
  const form = useAppForm({
    defaultValues: valuesOf(service),
    validators: {
      onDynamic: ({ value }) => {
        const fields = editServiceProblems(intl, value, { date: service.date, booked });
        return fields === undefined ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const change = menuInput(value);
      if (change === null) return;
      const refusal = await onSubmit(change);
      if (refusal === null) return;
      const field = openDayRefusalField(refusal);
      const message = editRefusalMessage(intl, refusal);
      // The form has neither a restaurant nor a date: such a refusal goes above the button.
      if (field === null || field === "restaurant" || field === "date") {
        setFormError(formApi, message);
      } else {
        setServerErrors(formApi, { [field]: message });
      }
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      <MenuServiceFields
        form={form}
        fields={MENU_FIELDS}
        today={today}
        now={now}
        accent={accentOf(service.restaurant)}
        capacityHelp={booked === 0 ? undefined : intl.formatMessage(bookedHelp, { booked })}
        lockedPrices={service.totals.bookings === 0 ? null : service.detail.prices}
        pricesHelp={
          service.totals.bookings === 0 ? (
            <FormattedMessage
              id="staff.edit.prices.help"
              defaultMessage="Les prix pourront changer tant que personne n'a réservé."
              description="modifier un service : aide sous les prix, encore modifiables"
            />
          ) : (
            <FormattedMessage
              id="staff.edit.prices.locked"
              defaultMessage="Des personnes ont réservé à ces prix : ils ne changent plus."
              description="modifier un service : aide sous les prix, figés par les réservations"
            />
          )
        }
      />
      <form.FormAlert />
      <form.SubmitButton
        pendingLabel={
          <FormattedMessage
            id="staff.edit.pending"
            defaultMessage="Enregistrement…"
            description="modifier un service : bouton pendant l'envoi"
          />
        }
      >
        <FormattedMessage
          id="staff.edit.submit"
          defaultMessage="Enregistrer"
          description="modifier un service : bouton d'envoi"
        />
      </form.SubmitButton>
    </Form>
  );
}
