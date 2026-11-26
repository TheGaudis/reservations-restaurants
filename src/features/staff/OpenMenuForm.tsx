import { useSelector } from "@tanstack/react-form";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { DEFAULT_CUTOFF_TIME } from "@/domain/cutoff";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import type { MenuService } from "@/features/services/services-query";
import { CutoffFields, DayTextFields } from "@/features/staff/DayFields";
import { MenuServiceFields } from "@/features/staff/MenuServiceFields";
import {
  openDayRefusalField,
  openDayRefusalMessage,
  type OpenDayRefusal,
} from "@/features/staff/open-day-errors";
import {
  openDayInput,
  openDayProblems,
  priceInputs,
  type OpenDayInput,
  type OpenDayValues,
  type PriceInputs,
} from "@/features/staff/open-day-rules";
import { PastMenuPicker } from "@/features/staff/PastMenuPicker";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/OpenMenuForm.module.css";

const DAY_TEXT_FIELDS = { theme: "theme", note: "note" } as const;
const CUTOFF_FIELDS = { cutoffDate: "cutoffDate", cutoffTime: "cutoffTime" } as const;

const menuModeLabel = defineMessage({
  id: "staff.open.mode.menu",
  defaultMessage: "Menu sur place",
  description: "ouvrir un jour : choix d'un menu servi sur place, réservé par couverts",
});
const itemsModeLabel = defineMessage({
  id: "staff.open.mode.items",
  defaultMessage: "Plats à emporter",
  description: "ouvrir un jour : choix de plats à emporter, commandés à la portion",
});

const NO_PRICES: PriceInputs = { student: "", staff: "", external: "" };

const MENU_FIELDS = {
  menu: "menu",
  theme: "theme",
  note: "note",
  capacity: "capacity",
  cutoffDate: "cutoffDate",
  cutoffTime: "cutoffTime",
  prices: "prices",
} as const;

interface OpenMenuFormProps {
  /** The restaurants that can open a day, with the prices a day starts from. */
  restaurants: readonly Restaurant[];
  /** The restaurant chosen first; `null`: none until the staff choose. */
  initialRestaurant: string | null;
  /** Today in Paris. */
  today: IsoDate;
  /** The instant the page was loaded at: a cutoff before it is already past. */
  now: number;
  /** Day the form starts on; `""`: none until the staff choose. */
  initialDate: IsoDate;
  /** Whether a restaurant already has a service on a day. */
  isOpen: (restaurant: string, iso: IsoDate) => boolean;
  /** Seats a restaurant opened its latest day with; `null` when it never opened one. */
  usualCapacity: (restaurant: string) => number | null;
  /** Past services of both restaurants, most recent first: their menus can be taken again. */
  pastServices: readonly MenuService[];
  /** Opens the day; resolves to the refusal, or to `null` once the day is open. */
  onSubmit: (day: OpenDayInput) => Promise<OpenDayRefusal | null>;
}

/**
 * « Ouvrir un jour » in `menu` mode: the restaurant, the day, what is served, the number of seats, when the bookings
 * close and the prices. Choosing a restaurant fills the seats and the prices it usually opens with, until the
 * staff change them; the cutoff starts at 10:00 and its day follows the date until the staff choose one.
 */
export function OpenMenuForm({
  restaurants,
  initialRestaurant,
  today,
  now,
  initialDate,
  isOpen,
  usualCapacity,
  pastServices,
  onSubmit,
}: OpenMenuFormProps) {
  const intl = useIntl();
  const restaurantOf = (slug: string | null) =>
    restaurants.find((restaurant) => restaurant.slug === slug);
  const initial = restaurantOf(initialRestaurant);
  const defaultValues: OpenDayValues = {
    restaurant: initial === undefined ? null : initial.slug,
    date: initialDate,
    mode: "menu",
    menu: "",
    theme: "",
    note: "",
    capacity: initial === undefined ? null : usualCapacity(initial.slug),
    cutoffDate: initialDate,
    cutoffTime: DEFAULT_CUTOFF_TIME,
    prices: initial === undefined ? NO_PRICES : priceInputs(initial.defaultPrices),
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
  const chosen = useSelector(form.store, (state) => restaurantOf(state.values.restaurant));
  const mode = useSelector(form.store, (state) => state.values.mode);
  const accent = chosen === undefined ? undefined : accentOf(chosen.slug);
  const past =
    chosen === undefined
      ? []
      : pastServices.filter((service) => service.restaurant === chosen.slug);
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
            // Written without touching the fields: they keep following the restaurant until the staff type.
            if (form.getFieldMeta("capacity")?.isDirty !== true) {
              form.setFieldValue("capacity", usualCapacity(restaurant.slug), {
                dontUpdateMeta: true,
              });
            }
            const prices = priceInputs(restaurant.defaultPrices);
            for (const name of ["student", "staff", "external"] as const) {
              if (form.getFieldMeta(`prices.${name}`)?.isDirty === true) continue;
              form.setFieldValue(`prices.${name}`, prices[name], { dontUpdateMeta: true });
            }
          },
        }}
      >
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
      {chosen !== undefined && chosen.modes.includes("items") ? (
        <form.AppField name="mode">
          {(field) => (
            <field.SegmentedRadio
              legend={
                <FormattedMessage
                  id="staff.open.mode.label"
                  defaultMessage="Type de journée"
                  description="ouvrir un jour : libellé du choix entre un menu sur place et des plats à emporter"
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
            placeholder={
              <FormattedMessage
                id="staff.open.date.placeholder"
                defaultMessage="Choisir le jour"
                description="ouvrir un jour : bouton de la date tant qu'aucun jour n'est choisi"
              />
            }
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
      {mode === "items" ? (
        <>
          <DayTextFields form={form} fields={DAY_TEXT_FIELDS} />
          <CutoffFields
            form={form}
            fields={CUTOFF_FIELDS}
            today={today}
            now={now}
            accent={accent}
          />
          <p className={styles["hint"]}>
            <FormattedMessage
              id="staff.open.items.help"
              defaultMessage="Les plats, leurs prix, leurs quantités et leurs options s'ajoutent ensuite, sur la page du jour."
              description="ouvrir un jour de plats à emporter : aide au-dessus du bouton, les plats viennent après"
            />
          </p>
        </>
      ) : (
        <>
          {past.length === 0 ? null : (
            <PastMenuPicker
              services={past}
              onPick={(service) => {
                form.setFieldValue("menu", service.detail.menu);
                form.setFieldValue("theme", service.theme);
                form.setFieldValue("note", service.note);
              }}
            />
          )}
          <MenuServiceFields
            form={form}
            fields={MENU_FIELDS}
            today={today}
            now={now}
            accent={accent}
            capacityHelp={undefined}
            lockedPrices={null}
            pricesHelp={
              <FormattedMessage
                id="staff.open.prices.help"
                defaultMessage="Repris des tarifs du restaurant. Le jour garde ces prix, même si le restaurant change ses tarifs."
                description="ouvrir un jour : aide sous les prix, préremplis avec les tarifs du restaurant"
              />
            }
          />
        </>
      )}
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
