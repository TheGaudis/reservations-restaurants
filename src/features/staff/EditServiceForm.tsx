import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { cutoffParts } from "@/domain/cutoff";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { MenuService } from "@/features/services/services-query";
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
import { PastMenuPicker } from "@/features/staff/PastMenuPicker";
import type { MenuStaffService } from "@/features/staff/staff-service-query";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/DayForm.module.css";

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

const draftHelp = defineMessage({
  id: "staff.edit.draft.help",
  defaultMessage:
    "Ce jour est un brouillon : le menu et les couverts peuvent attendre, ils ne sont demandés qu'à la publication.",
  description: "modifier un brouillon : aide en haut du formulaire",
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
  /**
   * A draft or an open service, as staff see it: its bookings tell how low the seats may go and whether prices may
   * change.
   */
  service: MenuStaffService;
  /** Past services of the restaurant, most recent first: a draft can take their menus again. */
  pastServices: readonly MenuService[];
  /** Today in Paris. */
  today: IsoDate;
  /** The instant the page was loaded at: a cutoff before it is already past. */
  now: number;
  /** Saves the change; resolves to the refusal, or to `null` once saved. */
  onSubmit: (change: MenuInput) => Promise<OpenDayRefusal | null>;
}

/**
 * Changes what a `menu` service offers. Its day stays. The seats cannot go below those booked; the prices are shown
 * without fields once a booking exists, since its amount was computed with them. A draft may keep an empty menu and
 * no seat, and offers the menus of past days.
 */
export function EditServiceForm({
  service,
  pastServices,
  today,
  now,
  onSubmit,
}: EditServiceFormProps) {
  const intl = useIntl();
  const booked = service.totals.seats;
  const draft = service.status === "draft";
  const form = useAppForm({
    defaultValues: valuesOf(service),
    validators: {
      onDynamic: ({ value }) => {
        const fields = editServiceProblems(intl, value, { date: service.date, booked, draft });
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
      // The form has neither a restaurant nor dates: such a refusal goes above the button.
      if (field === null || field === "restaurant" || field === "dates") {
        setFormError(formApi, message);
      } else {
        setServerErrors(formApi, { [field]: message });
      }
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      {draft ? <p className={styles["hint"]}>{intl.formatMessage(draftHelp)}</p> : null}
      {draft && pastServices.length > 0 ? (
        <PastMenuPicker
          services={pastServices}
          onPick={(past) => {
            form.setFieldValue("menu", past.detail.menu);
            form.setFieldValue("theme", past.theme);
            form.setFieldValue("note", past.note);
          }}
        />
      ) : null}
      <MenuServiceFields
        form={form}
        fields={MENU_FIELDS}
        today={today}
        now={now}
        accent={accentOf(service.restaurant)}
        capacityHelp={booked === 0 ? undefined : intl.formatMessage(bookedHelp, { booked })}
        capacityMin={draft ? 0 : 1}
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
