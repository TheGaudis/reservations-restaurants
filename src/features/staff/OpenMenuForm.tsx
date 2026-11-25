import { useSelector } from "@tanstack/react-form";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { cutoffInstant, DEFAULT_CUTOFF_TIME } from "@/domain/cutoff";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import {
  openDayRefusalField,
  openDayRefusalMessage,
  type OpenDayRefusal,
} from "@/features/staff/open-day-errors";
import {
  openDayInput,
  CAPACITY_MAX,
  openDayProblems,
  type OpenDayInput,
  type OpenDayValues,
} from "@/features/staff/open-day-rules";
import { PriceList } from "@/features/staff/PriceList";
import { Note } from "@/ui/feedback/Alert";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/OpenMenuForm.module.css";

const menuPlaceholder = defineMessage({
  id: "staff.open.menu.placeholder",
  defaultMessage: "Ex. velouté de potimarron, suprême de volaille, tarte fine",
  description: "ouvrir un jour : exemple de menu",
});
const themePlaceholder = defineMessage({
  id: "staff.open.theme.placeholder",
  defaultMessage: "Ex. cuisine italienne",
  description: "ouvrir un jour : exemple de thème",
});
const capacityDecrement = defineMessage({
  id: "staff.open.capacity.decrement",
  defaultMessage: "Diminuer le nombre de couverts",
  description: "ouvrir un jour : nom du bouton − de la capacité",
});
const capacityIncrement = defineMessage({
  id: "staff.open.capacity.increment",
  defaultMessage: "Augmenter le nombre de couverts",
  description: "ouvrir un jour : nom du bouton + de la capacité",
});

interface OpenMenuFormProps {
  /** The restaurants that can open a day, with the prices a day copies. */
  restaurants: readonly Restaurant[];
  /** The restaurant chosen first; `null`: none until the staff choose. */
  initialRestaurant: string | null;
  /** Today in Paris. */
  today: IsoDate;
  /** The instant the page was loaded at: a cutoff before it is already past. */
  now: number;
  /** Day the form offers first. */
  initialDate: IsoDate;
  /** Whether a restaurant already has a service on a day. */
  isOpen: (restaurant: string, iso: IsoDate) => boolean;
  /** Opens the day; resolves to the refusal, or to `null` once the day is open. */
  onSubmit: (day: OpenDayInput) => Promise<OpenDayRefusal | null>;
}

/**
 * « Ouvrir un jour » in `menu` mode: the day, what is served, the number of seats and when the bookings close.
 * The cutoff starts at 10:00 on the day of the service and its day follows the date until the staff choose one.
 */
export function OpenMenuForm({
  restaurants,
  initialRestaurant,
  today,
  now,
  initialDate,
  isOpen,
  onSubmit,
}: OpenMenuFormProps) {
  const intl = useIntl();
  const defaultValues: OpenDayValues = {
    restaurant: initialRestaurant,
    date: initialDate,
    menu: "",
    theme: "",
    note: "",
    capacity: null,
    cutoffDate: initialDate,
    cutoffTime: DEFAULT_CUTOFF_TIME,
  };
  const form = useAppForm({
    defaultValues,
    validators: {
      onDynamic: ({ value }) => {
        const fields = openDayProblems(intl, value, { today, isOpen });
        return fields === undefined ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const day = openDayInput(value);
      if (day === null) return;
      const refusal = await onSubmit(day);
      if (refusal === null) return;
      const field = openDayRefusalField(refusal);
      const message = openDayRefusalMessage(intl, refusal);
      if (field === null) setFormError(formApi, message);
      else setServerErrors(formApi, { [field]: message });
    },
  });
  const closesAt = useSelector(form.store, (state) =>
    cutoffInstant(state.values.cutoffDate, state.values.cutoffTime),
  );
  const chosen = useSelector(form.store, (state) =>
    restaurants.find((restaurant) => restaurant.slug === state.values.restaurant),
  );
  const accent = chosen === undefined ? undefined : accentOf(chosen.slug);
  return (
    <Form form={form} className={styles["form"]}>
      <form.AppField name="restaurant">
        {(field) => (
          <field.SegmentedRadio
            legend={
              <FormattedMessage
                id="staff.open.restaurant.label"
                defaultMessage="Restaurant"
                description="ouvrir un jour : libellé du choix du restaurant"
              />
            }
            options={restaurants.map((restaurant) => ({
              value: restaurant.slug,
              label: restaurant.name,
            }))}
          />
        )}
      </form.AppField>
      <form.AppField
        name="date"
        listeners={{
          onChange: ({ value }) => {
            // Written without touching the field: its day keeps following until the staff choose one.
            if (form.getFieldMeta("cutoffDate")?.isDirty === true) return;
            form.setFieldValue("cutoffDate", value, { dontUpdateMeta: true });
          },
        }}
      >
        {(field) => (
          <field.DateField
            today={today}
            isMarked={(iso) => chosen !== undefined && isOpen(chosen.slug, iso)}
            accent={accent}
            label={
              <FormattedMessage
                id="staff.open.date.label"
                defaultMessage="Date"
                description="ouvrir un jour : libellé du jour du service"
              />
            }
          />
        )}
      </form.AppField>
      <form.AppField name="menu">
        {(field) => (
          <field.TextAreaField
            autoComplete="off"
            placeholder={intl.formatMessage(menuPlaceholder)}
            label={
              <FormattedMessage
                id="staff.open.menu.label"
                defaultMessage="Menu du jour"
                description="ouvrir un jour : libellé du menu"
              />
            }
          />
        )}
      </form.AppField>
      <form.AppField name="theme">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="done"
            placeholder={intl.formatMessage(themePlaceholder)}
            label={
              <FormattedMessage
                id="staff.open.theme.label"
                defaultMessage="Thème du jour (optionnel)"
                description="ouvrir un jour : libellé du thème"
              />
            }
          />
        )}
      </form.AppField>
      <form.AppField name="note">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="done"
            label={
              <FormattedMessage
                id="staff.open.note.label"
                defaultMessage="Note (optionnelle)"
                description="ouvrir un jour : libellé de la note affichée sur la fiche du jour"
              />
            }
            description={
              <FormattedMessage
                id="staff.open.note.help"
                defaultMessage="Affichée sur la fiche du jour : un horaire, une consigne."
                description="ouvrir un jour : aide sous le champ note"
              />
            }
          />
        )}
      </form.AppField>
      <form.AppField name="capacity">
        {(field) => (
          <field.NumberField
            min={1}
            max={CAPACITY_MAX}
            enterKeyHint="done"
            decrementLabel={intl.formatMessage(capacityDecrement)}
            incrementLabel={intl.formatMessage(capacityIncrement)}
            label={
              <FormattedMessage
                id="staff.open.capacity.label"
                defaultMessage="Nombre de couverts disponibles"
                description="ouvrir un jour : libellé de la capacité"
              />
            }
          />
        )}
      </form.AppField>
      <fieldset className={styles["group"]}>
        <legend className={styles["legend"]}>
          <FormattedMessage
            id="staff.open.cutoff.legend"
            defaultMessage="Fin des réservations en ligne"
            description="ouvrir un jour : titre du groupe jour et heure de fin des réservations"
          />
        </legend>
        <div className={styles["cutoff"]}>
          <form.AppField name="cutoffDate">
            {(field) => (
              <field.DateField
                today={today}
                accent={accent}
                label={
                  <FormattedMessage
                    id="staff.open.cutoffDate.label"
                    defaultMessage="Jour"
                    description="ouvrir un jour : libellé du jour de fin des réservations"
                  />
                }
              />
            )}
          </form.AppField>
          <form.AppField name="cutoffTime">
            {(field) => (
              <field.TextField
                type="time"
                autoComplete="off"
                enterKeyHint="done"
                label={
                  <FormattedMessage
                    id="staff.open.cutoffTime.label"
                    defaultMessage="Heure"
                    description="ouvrir un jour : libellé de l'heure de fin des réservations"
                  />
                }
              />
            )}
          </form.AppField>
        </div>
        <p className={styles["hint"]}>
          <FormattedMessage
            id="staff.open.cutoff.help"
            defaultMessage="Passé ce moment, les usagers ne peuvent plus réserver, modifier ni annuler. L'équipe le peut toujours."
            description="ouvrir un jour : aide sous le jour et l'heure de fin des réservations"
          />
        </p>
        {closesAt !== null && closesAt <= now ? (
          <Note tone="warning" live="status">
            <FormattedMessage
              id="staff.open.cutoff.late"
              defaultMessage="Ce moment est déjà passé : seule l'équipe pourra ajouter des réservations à ce jour."
              description="ouvrir un jour : avertissement quand la fin des réservations choisie est déjà passée"
            />
          </Note>
        ) : null}
      </fieldset>
      <div className={styles["group"]}>
        <div className={styles["prices"]}>
          <span className="kicker">
            <FormattedMessage
              id="staff.open.prices.title"
              defaultMessage="Tarifs de ce jour"
              description="ouvrir un jour : titre du rappel des tarifs qui seront copiés"
            />
          </span>
          {chosen === undefined ? (
            <p className={styles["hint"]}>
              <FormattedMessage
                id="staff.open.prices.noRestaurant"
                defaultMessage="Choisissez le restaurant pour voir ses tarifs."
                description="ouvrir un jour : à la place des tarifs, tant qu'aucun restaurant n'est choisi"
              />
            </p>
          ) : (
            <>
              <PriceList prices={chosen.defaultPrices} />
              <p className={styles["hint"]}>
                <FormattedMessage
                  id="staff.open.prices.help"
                  defaultMessage="Ce sont les tarifs actuels du restaurant ; le jour les garde ensuite. Un administrateur peut les modifier."
                  description="ouvrir un jour : note sous les tarifs copiés du restaurant"
                />
              </p>
            </>
          )}
        </div>
      </div>
      <form.FormAlert />
      <form.SubmitButton
        pendingLabel={
          <FormattedMessage
            id="staff.open.pending"
            defaultMessage="Ouverture en cours…"
            description="ouvrir un jour : bouton pendant l'envoi"
          />
        }
      >
        <FormattedMessage
          id="staff.open.submit"
          defaultMessage="Ouvrir ce jour"
          description="ouvrir un jour : bouton d'envoi"
        />
      </form.SubmitButton>
    </Form>
  );
}
