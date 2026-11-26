import type { ReactNode } from "react";
import { defineMessage, FormattedMessage } from "react-intl";

import { cutoffInstant } from "@/domain/cutoff";
import type { IsoDate } from "@/domain/paris";
import type { MenuPrices } from "@/domain/pricing";
import { CAPACITY_MAX, type MenuFieldValues } from "@/features/staff/open-day-rules";
import { PriceList } from "@/features/staff/PriceList";
import { intl } from "@/intl/intl";
import { Note } from "@/ui/feedback/Alert";
import { withFieldGroup } from "@/ui/form/app-form";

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
  lockedPrices: null,
  pricesHelp: null,
};

/**
 * What a `menu` service offers, shared by the forms that open and edit one: the menu and its texts, the seats, when
 * the online bookings close, and the prices.
 */
export const MenuServiceFields = withFieldGroup({
  defaultValues: menuDefaults,
  props: menuProps,
  render: ({ group, today, now, accent, capacityHelp, lockedPrices, pricesHelp }) => (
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
      <group.AppField name="theme">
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
      </group.AppField>
      <group.AppField name="note">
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
      </group.AppField>
      <group.AppField name="capacity">
        {(field) => (
          <field.NumberField
            min={1}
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
      <fieldset className={styles["group"]}>
        <legend className={styles["legend"]}>
          <FormattedMessage
            id="staff.open.cutoff.legend"
            defaultMessage="Fin des réservations en ligne"
            description="ouvrir un jour : titre du groupe jour et heure de fin des réservations"
          />
        </legend>
        <div className={styles["cutoff"]}>
          <group.AppField name="cutoffDate">
            {(field) => (
              <field.DateField
                today={today}
                accent={accent}
                placeholder={
                  <FormattedMessage
                    id="staff.open.cutoffDate.placeholder"
                    defaultMessage="Le jour du service"
                    description="ouvrir un jour : jour de fin des réservations tant que la date du service n'est pas choisie"
                  />
                }
                label={
                  <FormattedMessage
                    id="staff.open.cutoffDate.label"
                    defaultMessage="Jour"
                    description="ouvrir un jour : libellé du jour de fin des réservations"
                  />
                }
              />
            )}
          </group.AppField>
          <group.AppField name="cutoffTime">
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
          </group.AppField>
        </div>
        <p className={styles["hint"]}>
          <FormattedMessage
            id="staff.open.cutoff.help"
            defaultMessage="Passé ce moment, les usagers ne peuvent plus réserver, modifier ni annuler. L'équipe le peut toujours."
            description="ouvrir un jour : aide sous le jour et l'heure de fin des réservations"
          />
        </p>
        <group.Subscribe
          selector={(state) =>
            state.values.cutoffDate !== "" &&
            (cutoffInstant(state.values.cutoffDate, state.values.cutoffTime) ?? Infinity) <= now
          }
        >
          {(past) =>
            past ? (
              <Note tone="warning" live="status">
                <FormattedMessage
                  id="staff.open.cutoff.late"
                  defaultMessage="Ce moment est déjà passé : seule l'équipe pourra ajouter des réservations à ce jour."
                  description="ouvrir un jour : avertissement quand la fin des réservations choisie est déjà passée"
                />
              </Note>
            ) : null
          }
        </group.Subscribe>
      </fieldset>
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
