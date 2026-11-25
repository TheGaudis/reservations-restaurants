import type { AnyFormApi } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { defineMessage } from "react-intl";

import { menuTotal, seatCount, type Guests, type MenuPrices } from "@/domain/pricing";
import { externalsLabel, staffLabel, studentsLabel } from "@/features/booking/booking-messages";
import { guestsOf, NOBODY, type BookingValues } from "@/features/booking/booking-rules";
import { formatCents, liveTotalText } from "@/intl/amounts";
import { intl } from "@/intl/intl";
import { withFieldGroup } from "@/ui/form/app-form";
import { errorText } from "@/ui/form/errors";
import { ErrorMark, useSubmitted } from "@/ui/form/FieldShell";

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
  /** Names the three counters, with `max` when it helps. */
  legend: ReactNode;
  /** Most people the counters may hold together. */
  max: number;
  /** People the booking holds besides the counters (the account's own seat), in the live total. */
  base: Guests;
  /** Prices of the service, in the labels and the live total. */
  prices: MenuPrices;
  /** Id of the message under the row, unique in the page. */
  errorId: string;
}

const seatProps: SeatCountersProps = {
  legend: null,
  max: 0,
  base: NOBODY,
  prices: { student: 0, staff: 0, external: 0 },
  errorId: "",
};

/** A string, so that the subscription renders only when the text changes. */
function liveTotal(values: SeatValues, base: Guests, prices: MenuPrices): string {
  const guests = guestsOf({ ...values, observation: "" }, base);
  return liveTotalText(seatCount(guests), menuTotal(guests, prices));
}

/** The message of the three counters, under their row. It waits for the submit: the − and + buttons never take the focus. */
interface CountersErrorProps {
  form: Pick<AnyFormApi, "store">;
  errors: readonly unknown[];
  errorId: string;
}

function CountersError({ form, errors, errorId }: CountersErrorProps) {
  const submitted = useSubmitted(form);
  const message = errorText(errors);
  return !submitted || message === "" ? null : (
    <p className={styles["error"]}>
      <ErrorMark />
      <span id={errorId}>{message}</span>
    </p>
  );
}

/**
 * Students, staff and externals under their legend, each with its price and −/+ buttons, one message under the row
 * for the three counters, then the live total. Bound to the fields `students`, `staff` and `externals` of the
 * form.
 */
export const SeatCounters = withFieldGroup({
  defaultValues: seatDefaults,
  props: seatProps,
  render: ({ group, legend, max, base, prices, errorId }) => (
    <>
      <fieldset className={styles["group"]}>
        <legend className={styles["legend"]}>{legend}</legend>
        <div className={styles["row"]}>
          {COUNTERS.map((counter) => {
            const label = intl.formatMessage(counter.label);
            return (
              <group.AppField key={counter.name} name={counter.name}>
                {(field) => (
                  <field.NumberField
                    label={intl.formatMessage(withPriceLabel, {
                      label,
                      price: formatCents(prices[counter.price]),
                    })}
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
          {(field) => (
            <CountersError form={group.form} errors={field.state.meta.errors} errorId={errorId} />
          )}
        </group.Field>
      </fieldset>
      <group.Subscribe selector={(state) => liveTotal(state.values, base, prices)}>
        {(total) => (
          <p className={styles["total"]} aria-live="polite">
            {total}
          </p>
        )}
      </group.Subscribe>
    </>
  ),
});
