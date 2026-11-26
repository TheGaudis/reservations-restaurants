import { StaffOrderForm } from "@/features/staff/StaffOrderForm";
import { itemsService } from "@/test/services";
import { itemsStaffService, SAMPLE_ORDERS } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

// The form staff fill for someone else's order. Its submit is refused: the stories show states.

const service = itemsStaffService(itemsService());
const submitText = {
  id: "staff.addOrder.submit",
  defaultMessage: "Ajouter la commande · {total}",
} as const;

const meta = preview.meta({
  component: StaffOrderForm,
  args: { service, order: null, submitText, onSubmit: () => Promise.resolve(null) },
  globals: { accent: "r2" },
});

/** A new order: the name, which also finds accounts, then the items. */
export const New = meta.story();

/** A typed order being changed: its name and its lines. */
export const ChangingTyped = meta.story({ args: { order: SAMPLE_ORDERS[3] ?? null } });

/** An account's order being changed: the account, which the form does not change. */
export const ChangingAccount = meta.story({ args: { order: SAMPLE_ORDERS[0] ?? null } });
