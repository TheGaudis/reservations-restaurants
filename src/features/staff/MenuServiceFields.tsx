import type { ReactNode } from "react";
import { defineMessage, FormattedMessage } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import type { MenuPrices } from "@/domain/pricing";
import { CutoffFields, DayTextFields } from "@/features/staff/DayFields";
import { CAPACITY_MAX, type MenuFieldValues } from "@/features/staff/open-day-rules";
import { PriceList } from "@/features/staff/PriceList";
import { intl } from "@/intl/intl";
import { withFieldGroup } from "@/ui/form/app-form";

import styles from "@/features/staff/DayForm.module.css";

const menuPlaceholder = defineMessage({
  id: "staff.open.menu.placeholder",
  defaultMessage: "Ex. velouté de potimarron, suprême de volaille, tarte fine",
  description: "ouvrir un jour : exemple de menu",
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
const studentPrice = defineMessage({
  id: "staff.open.price.student",
  defaultMessage: "Élève",
  description: "ouvrir ou modifier un jour : libellé du prix d'un couvert élève",
});
const staffPrice = defineMessage({
  id: "staff.open.price.staff",
  defaultMessage: "Personnel",
  description: "ouvrir ou modifier un jour : libellé du prix d'un couvert personnel",
});
const externalPrice = defineMessage({
  id: "staff.open.price.external",
  defaultMessage: "Extérieur",
  description: "ouvrir ou modifier un jour : libellé du prix d'un couvert extérieur",
});

const DAY_TEXT_FIELDS = { theme: "theme", note: "note" } as const;
const CUTOFF_FIELDS = { cutoffDate: "cutoffDate", cutoffTime: "cutoffTime" } as const;

const PRICES = [
  { name: "prices.student", label: studentPrice },
  { name: "prices.staff", label: staffPrice },
  { name: "prices.external", label: externalPrice },
] as const;

const menuDefaults: MenuFieldValues = {
  menu: "",
  theme: "",
  note: "",
  capacity: null,
  cutoffDate: "",
  cutoffTime: "",
  prices: { student: "", staff: "", external: "" },
};

interface MenuServiceFieldsProps {
  /** Today in Paris. */
  today: IsoDate;
  /** The instant the page was loaded at: a cutoff before it is already past. */
  now: number;
  /** Accent of the calendars, rendered in a portal outside the column. */
  accent: "r1" | "r2" | undefined;
  /** Under the seats: how many are already booked, when it matters. */
  capacityHelp: ReactNode;
  /** The fewest seats the field steps down to: 0 on a draft, 1 once published. */
  capacityMin: number;
  /** Prices that can no longer change, shown instead of their fields; `null`: the fields. */
  lockedPrices: MenuPrices | null;
  /** Under the prices. */
  pricesHelp: ReactNode;
}

const menuProps: MenuServiceFieldsProps = {
  today: "",
  now: 0,
  accent: undefined,
  capacityHelp: null,
  capacityMin: 1,
  lockedPrices: null,
  pricesHelp: null,
};

/**
 * What a `menu` service offers, as the form that edits one shows it: the menu and its texts, the seats, when
 * the online bookings close, and the prices.
 */
export const MenuServiceFields = withFieldGroup({
  defaultValues: menuDefaults,
  props: menuProps,
  render: ({ group, today, now, accent, capacityHelp, capacityMin, lockedPrices, pricesHelp }) => (
    <>
      <group.AppField name="menu">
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
      </group.AppField>
      <DayTextFields form={group} fields={DAY_TEXT_FIELDS} />
      <group.AppField name="capacity">
        {(field) => (
          <field.NumberField
            min={capacityMin}
            max={CAPACITY_MAX}
            enterKeyHint="done"
            decrementLabel={intl.formatMessage(capacityDecrement)}
            incrementLabel={intl.formatMessage(capacityIncrement)}
            description={capacityHelp}
            label={
              <FormattedMessage
                id="staff.open.capacity.label"
                defaultMessage="Nombre de couverts disponibles"
                description="ouvrir un jour : libellé de la capacité"
              />
            }
          />
        )}
      </group.AppField>
      <CutoffFields form={group} fields={CUTOFF_FIELDS} today={today} now={now} accent={accent} />
      <fieldset className={styles["group"]}>
        <legend className={styles["legend"]}>
          <FormattedMessage
            id="staff.open.prices.title"
            defaultMessage="Tarifs de ce jour"
            description="ouvrir un jour : titre du groupe des prix d'un couvert"
          />
        </legend>
        {lockedPrices === null ? (
          <div className={styles["prices"]}>
            {PRICES.map((price) => (
              <group.AppField key={price.name} name={price.name}>
                {(field) => (
                  <field.PriceField enterKeyHint="done" label={intl.formatMessage(price.label)} />
                )}
              </group.AppField>
            ))}
          </div>
        ) : (
          <div className={styles["locked"]}>
            <PriceList prices={lockedPrices} />
          </div>
        )}
        <p className={styles["hint"]}>{pricesHelp}</p>
      </fieldset>
    </>
  ),
});
