import { useSelector } from "@tanstack/react-form";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import {
  draftRefusalMessage,
  openDayRefusalField,
  type DraftRefusal,
} from "@/features/staff/open-day-errors";
import {
  draftInput,
  draftProblems,
  type DraftInput,
  type DraftValues,
} from "@/features/staff/open-day-rules";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/DayForm.module.css";

const menuModeLabel = defineMessage({
  id: "staff.open.mode.menu",
  defaultMessage: "Menu sur place",
  description: "nouveau jour : choix d'un menu servi sur place, réservé par couverts",
});
const submitText = defineMessage<{ count: number }>({
  id: "staff.open.submit",
  defaultMessage:
    "{count, plural, =0 {Créer le brouillon} one {Créer le brouillon} other {Créer # brouillons}}",
  description:
    "nouveau jour : bouton d'envoi, qui crée un brouillon par jour choisi ; {count} : nombre de jours choisis",
});
const itemsModeLabel = defineMessage({
  id: "staff.open.mode.items",
  defaultMessage: "Plats à emporter",
  description: "nouveau jour : choix de plats à emporter, commandés à la portion",
});

interface CreateDraftFormProps {
  /** The restaurants that can open a day, with the modes each may open in. */
  restaurants: readonly Restaurant[];
  /** The restaurant chosen first; `null`: none until the staff choose. */
  initialRestaurant: string | null;
  /** Today in Paris. */
  today: IsoDate;
  /** Days the form starts with; empty: none until the staff choose. */
  initialDates: IsoDate[];
  /** A day whose month the calendar opens on, chosen or not (a day the restaurant already has). */
  initialMonth?: IsoDate | undefined;
  /** Whether a restaurant already has a service on a day, drafts and cancelled ones included. */
  isOpen: (restaurant: string, iso: IsoDate) => boolean;
  /** Creates the drafts; resolves to the refusal, or to `null` once they exist. */
  onSubmit: (drafts: DraftInput) => Promise<DraftRefusal | null>;
}

/**
 * « Nouveau jour »: the restaurant, the mode where the restaurant has two, and one day or several. Each day starts as
 * a draft, which the staff fill in and publish from its page.
 */
export function CreateDraftForm({
  restaurants,
  initialRestaurant,
  today,
  initialDates,
  initialMonth,
  isOpen,
  onSubmit,
}: CreateDraftFormProps) {
  const intl = useIntl();
  const restaurantOf = (slug: string | null) =>
    restaurants.find((restaurant) => restaurant.slug === slug);
  const initial = restaurantOf(initialRestaurant);
  const defaultValues: DraftValues = {
    restaurant: initial === undefined ? null : initial.slug,
    dates: initialDates,
    mode: "menu",
  };
  const form = useAppForm({
    defaultValues,
    validators: {
      onDynamic: ({ value }) => {
        const fields = draftProblems(intl, value, { today, isOpen });
        return fields === undefined ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const draft = draftInput(value);
      if (draft === null) return;
      const refusal = await onSubmit(draft);
      if (refusal === null) return;
      const field = openDayRefusalField(refusal.code);
      const message = draftRefusalMessage(intl, refusal);
      if (field === "restaurant" || field === "dates" || field === "mode") {
        setServerErrors(formApi, { [field]: message });
      } else {
        setFormError(formApi, message);
      }
    },
  });
  const chosen = useSelector(form.store, (state) => restaurantOf(state.values.restaurant));
  const count = useSelector(form.store, (state) => state.values.dates.length);
  // The calendar takes the colour of the restaurant chosen, whatever the page started with.
  const accent = chosen === undefined ? undefined : accentOf(chosen.slug);
  return (
    <Form form={form} className={styles["form"]}>
      <form.AppField
        name="restaurant"
        listeners={{
          onChange: ({ value }) => {
            const restaurant = restaurantOf(value);
            if (restaurant === undefined) return;
            if (!restaurant.modes.includes(form.getFieldValue("mode"))) {
              form.setFieldValue("mode", "menu");
            }
            // The days the new restaurant already has cannot be created: they are dropped.
            const dates = form.getFieldValue("dates");
            const free = dates.filter((iso) => !isOpen(restaurant.slug, iso));
            if (free.length < dates.length) form.setFieldValue("dates", free);
          },
        }}
      >
        {(field) => (
          <field.SegmentedRadio
            legend={
              <FormattedMessage
                id="staff.open.restaurant.label"
                defaultMessage="Restaurant"
                description="nouveau jour : libellé du choix du restaurant"
              />
            }
            options={restaurants.map((restaurant) => ({
              value: restaurant.slug,
              label: restaurant.name,
            }))}
          />
        )}
      </form.AppField>
      {chosen !== undefined && chosen.modes.includes("items") ? (
        <form.AppField name="mode">
          {(field) => (
            <field.SegmentedRadio
              legend={
                <FormattedMessage
                  id="staff.open.mode.label"
                  defaultMessage="Type de journée"
                  description="nouveau jour : libellé du choix entre un menu sur place et des plats à emporter"
                />
              }
              options={[
                { value: "menu", label: intl.formatMessage(menuModeLabel) },
                { value: "items", label: intl.formatMessage(itemsModeLabel) },
              ]}
            />
          )}
        </form.AppField>
      ) : null}
      <div data-accent={accent}>
        <form.AppField name="dates">
          {(field) => (
            <field.MultiDateField
              today={today}
              initialMonth={initialMonth}
              isTaken={(iso) => chosen !== undefined && isOpen(chosen.slug, iso)}
              label={
                <FormattedMessage
                  id="staff.open.dates.label"
                  defaultMessage="Jours"
                  description="nouveau jour : libellé du calendrier où l'on choisit un ou plusieurs jours"
                />
              }
            />
          )}
        </form.AppField>
      </div>
      <p className={styles["hint"]}>
        <FormattedMessage
          id="staff.open.draft.help"
          defaultMessage="Chaque jour est créé en brouillon : invisible pour les usagers tant qu'il n'est pas publié. Le menu, les couverts ou les plats se complètent ensuite, sur sa page."
          description="nouveau jour : aide au-dessus du bouton, chaque jour reste un brouillon jusqu'à sa publication"
        />
      </p>
      <form.FormAlert />
      <form.SubmitButton
        pendingLabel={
          <FormattedMessage
            id="staff.open.pending"
            defaultMessage="Création…"
            description="nouveau jour : bouton pendant l'envoi"
          />
        }
      >
        {intl.formatMessage(submitText, { count })}
      </form.SubmitButton>
    </Form>
  );
}
