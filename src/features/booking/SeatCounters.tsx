import { defineMessage, FormattedMessage } from "react-intl";

import { menuTotal, seatCount, type MenuPrices } from "@/domain/pricing";
import { externalsLabel, staffLabel, studentsLabel } from "@/features/booking/booking-messages";
import { guestsOf, type BookingValues } from "@/features/booking/booking-rules";
import { formatCents, liveTotalText } from "@/intl/amounts";
import { intl } from "@/intl/intl";
import { withFieldGroup } from "@/ui/form/app-form";
import { errorText } from "@/ui/form/errors";
import { ErrorMark } from "@/ui/form/FieldShell";

import styles from "@/features/booking/SeatCounters.module.css";

const withPriceLabel = defineMessage<{ label: string; price: string }>({
  id: "booking.form.seats.withPrice",
  defaultMessage: "{label} · {price}",
  description: "libellé d'un compteur avec son tarif (« Élèves · 4,95 € »)",
});
const decrementLabel = defineMessage<{ label: string }>({
  id: "booking.form.seats.decrement",
  defaultMessage: "Diminuer : {label}",
  description: "bouton − d'un compteur du formulaire de réservation",
});
const incrementLabel = defineMessage<{ label: string }>({
  id: "booking.form.seats.increment",
  defaultMessage: "Augmenter : {label}",
  description: "bouton + d'un compteur du formulaire de réservation",
});

const COUNTERS = [
  { name: "students", label: studentsLabel, price: "student" },
  { name: "staff", label: staffLabel, price: "staff" },
  { name: "externals", label: externalsLabel, price: "external" },
] as const;

type SeatValues = Pick<BookingValues, "students" | "staff" | "externals">;

const seatDefaults: SeatValues = { students: null, staff: null, externals: null };

interface SeatCountersProps {
  /** Seats this booking may hold: those left that day, plus its own when it is edited. */
  max: number;
  /** Prices of the service, in the labels and the live total; `null` for a service imported without prices. */
  prices: MenuPrices | null;
  /** Id of the message under the row, unique in the page. */
  errorId: string;
  /** Help under the legend; empty: none. */
  help: string;
}

const seatProps: SeatCountersProps = { max: 0, prices: null, errorId: "", help: "" };

/** A string, so that the subscription renders only when the text changes. */
function liveTotal(values: SeatValues, prices: MenuPrices | null): string {
  const guests = guestsOf({ ...values, observation: "" });
  return liveTotalText(seatCount(guests), menuTotal(guests, prices));
}

/**
 * « Nombre de personnes ({max} au maximum) »: students, staff and externals, each with its price and −/+ buttons,
 * one message under the row for the three counters, then the live total. Bound to the fields `students`, `staff`
 * and `externals` of the form.
 */
export const SeatCounters = withFieldGroup({
  defaultValues: seatDefaults,
  props: seatProps,
  render: ({ group, max, prices, errorId, help }) => (
    <>
      <fieldset className={styles["group"]}>
        <legend className={styles["legend"]}>
          <FormattedMessage
            id="booking.form.seats.legend"
            defaultMessage="Nombre de personnes ({max, number} au maximum)"
            description="légende des compteurs du formulaire de réservation ; {max} : couverts encore libres"
            values={{ max }}
          />
        </legend>
        {help === "" ? null : <p className={styles["help"]}>{help}</p>}
        <div className={styles["row"]}>
          {COUNTERS.map((counter) => {
            const label = intl.formatMessage(counter.label);
            return (
              <group.AppField key={counter.name} name={counter.name}>
                {(field) => (
                  <field.NumberField
                    label={
                      prices === null
                        ? label
                        : intl.formatMessage(withPriceLabel, {
                            label,
                            price: formatCents(prices[counter.price]),
                          })
                    }
                    decrementLabel={intl.formatMessage(decrementLabel, { label })}
                    incrementLabel={intl.formatMessage(incrementLabel, { label })}
                    max={max}
                    errorShownBy={errorId}
                  />
                )}
              </group.AppField>
            );
          })}
        </div>
        <group.Field name="students">
          {(field) => {
            const message = errorText(field.state.meta.errors);
            return message === "" ? null : (
              <p className={styles["error"]}>
                <ErrorMark />
                <span id={errorId}>{message}</span>
              </p>
            );
          }}
        </group.Field>
      </fieldset>
      <group.Subscribe selector={(state) => liveTotal(state.values, prices)}>
        {(total) => (
          <p className={styles["total"]} aria-live="polite">
            {total}
          </p>
        )}
      </group.Subscribe>
    </>
  ),
});
