import { useIntl, type MessageDescriptor } from "react-intl";

import { orderTotal, portionPrices, portionsAvailable } from "@/domain/pricing";
import {
  orderDefaults,
  orderLines,
  orderProblems,
  type OrderValues,
} from "@/features/booking/order-rules";
import {
  nothingOrdered,
  observationLabel,
  observationPlaceholder,
  reportOrderRefusal,
  type OrderInput,
} from "@/features/booking/OrderForm";
import { OrderLines } from "@/features/booking/OrderLines";
import type { PublicItem } from "@/features/services/services-query";
import { AccountCard, PersonFields } from "@/features/staff/PersonFields";
import { staffPersonRefusal } from "@/features/staff/staff-booking-errors";
import {
  personProblems,
  type PersonKind,
  type PersonValues,
} from "@/features/staff/staff-booking-rules";
import type { ItemsStaffService, StaffOrder } from "@/features/staff/staff-service-query";
import { formatCents } from "@/intl/amounts";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/StaffBookingForm.module.css";

/** Values of the form staff fill for someone else's order. */
export interface StaffOrderValues extends OrderValues, PersonValues {}

/** The items of a day as the order form takes them, with the portions left from what staff see. */
function orderableItems(service: ItemsStaffService): PublicItem[] {
  return service.detail.items.map((item) => ({
    id: item.id,
    name: item.name,
    price: item.price,
    left: Math.max(0, item.stock - item.ordered),
    optionGroups: item.optionGroups,
  }));
}

/** Who the form is about, from the order it changes (`null`: a new one). */
function personKindOf(order: StaffOrder | null): PersonKind {
  if (order === null) return "new";
  return order.accountId === null ? "typed" : "account";
}

interface StaffOrderFormProps {
  service: ItemsStaffService;
  /** The order to change; `null` to add one. */
  order: StaffOrder | null;
  /** The button's text, from the amount (« Ajouter la commande · {total} »). */
  submitText: MessageDescriptor;
  /** Sends the values; throws the refusal of the backend. */
  onSubmit: (values: StaffOrderValues, input: OrderInput) => Promise<unknown>;
}

/**
 * An order staff write for someone else: a typed name, or an account found by that same name, as for a booking;
 * then the items, their choices and a remark, as a diner orders. An order being changed keeps its person: its
 * typed name can be corrected, an account's cannot.
 */
export function StaffOrderForm({ service, order, submitText, onSubmit }: StaffOrderFormProps) {
  const intl = useIntl();
  const kind = personKindOf(order);
  const items = orderableItems(service);
  const held = order === null ? null : { lines: order.lines, observation: order.observation };
  const available = portionsAvailable(items, held === null ? [] : held.lines);
  const prices = portionPrices(items, held === null ? [] : held.lines);
  const defaultValues: StaffOrderValues = {
    ...orderDefaults(items, held),
    name: order === null ? "" : (order.name ?? ""),
    className: order === null ? "" : (order.className ?? ""),
    account: null,
  };
  const form = useAppForm({
    defaultValues,
    validators: {
      onDynamic: ({ value }: { value: StaffOrderValues }) => {
        const fields = {
          ...orderProblems(intl, value, items, available)?.fields,
          ...personProblems(intl, value, kind),
        };
        return Object.keys(fields).length === 0 ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const lines = orderLines(value, items);
      if (lines.length === 0) {
        setFormError(formApi, intl.formatMessage(nothingOrdered));
        return;
      }
      try {
        await onSubmit(value, { lines, observation: value.observation.trim() });
      } catch (error) {
        const person = staffPersonRefusal(intl, error);
        if (person === null) reportOrderRefusal(intl, formApi, error, value, items);
        else if (person.field === null) setFormError(formApi, person.message);
        else setServerErrors(formApi, { [person.field]: person.message });
      }
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      {order !== null && order.accountId !== null ? (
        <AccountCard name={order.name} className={order.className} />
      ) : (
        <PersonFields
          form={form}
          fields={{ name: "name", className: "className", account: "account" }}
          kind={kind}
        />
      )}
      <OrderLines form={form} fields={{ lines: "lines" }} items={items} available={available} />
      <form.AppField name="observation">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="done"
            label={intl.formatMessage(observationLabel)}
            placeholder={intl.formatMessage(observationPlaceholder)}
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <form.Subscribe
        selector={(state) =>
          intl.formatMessage(submitText, {
            total: formatCents(orderTotal(orderLines(state.values, items), prices)),
          })
        }
      >
        {(label) => <form.SubmitButton>{label}</form.SubmitButton>}
      </form.Subscribe>
    </Form>
  );
}
