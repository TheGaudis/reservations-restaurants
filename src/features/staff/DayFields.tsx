import { FormattedMessage, defineMessage } from "react-intl";

import { cutoffInstant } from "@/domain/cutoff";
import type { IsoDate } from "@/domain/paris";
import { intl } from "@/intl/intl";
import { Note } from "@/ui/feedback/Alert";
import { withFieldGroup } from "@/ui/form/app-form";

import styles from "@/features/staff/OpenMenuForm.module.css";

const themePlaceholder = defineMessage({
  id: "staff.open.theme.placeholder",
  defaultMessage: "Ex. cuisine italienne",
  description: "ouvrir un jour : exemple de thème",
});

/** The texts of a day of either mode. */
export const DayTextFields = withFieldGroup({
  defaultValues: { theme: "", note: "" },
  render: ({ group }) => (
    <>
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
    </>
  ),
});

interface CutoffProps {
  /** Today in Paris. */
  today: IsoDate;
  /** The instant the page was loaded at: a cutoff before it is already past. */
  now: number;
  /** Accent of the calendar, rendered in a portal outside the column. */
  accent: "r1" | "r2" | undefined;
}

const cutoffProps: CutoffProps = { today: "", now: 0, accent: undefined };

/** When the online bookings or orders of a day close, as a day and a time, with a warning once it is past. */
export const CutoffFields = withFieldGroup({
  defaultValues: { cutoffDate: "", cutoffTime: "" },
  props: cutoffProps,
  render: ({ group, today, now, accent }) => (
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
  ),
});
