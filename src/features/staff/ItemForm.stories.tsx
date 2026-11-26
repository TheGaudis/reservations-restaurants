import { itemValues } from "@/features/staff/item-rules";
import { ItemForm } from "@/features/staff/ItemForm";
import { FILLING } from "@/test/services";
import { staffItem } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: ItemForm,
  args: {
    initial: itemValues(null),
    ordered: 0,
    submitLabel: "Ajouter le plat",
    onSubmit: () => Promise.resolve(null),
  },
  globals: { accent: "r2" },
});

/** A new item: every field empty, no option. */
export const New = meta.story();

/** An item already ordered, with a required choice: the quantity says how many portions are taken. */
export const Ordered = meta.story({
  args: {
    initial: itemValues(staffItem("Lasagnes", { ordered: 7, optionGroups: [FILLING] })),
    ordered: 7,
    submitLabel: "Enregistrer",
  },
});
