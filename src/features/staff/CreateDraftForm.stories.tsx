import { CreateDraftForm } from "@/features/staff/CreateDraftForm";
import { TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: CreateDraftForm,
  args: {
    restaurants: RESTAURANTS,
    initialRestaurant: null,
    today: TODAY,
    initialDate: "",
    isOpen: () => false,
    onSubmit: () => Promise.resolve(null),
  },
});

/** Nothing chosen yet. */
export const Empty = meta.story();

/** Aristide chosen from the link of a day: it also offers a takeaway day. */
export const Aristide = meta.story({
  args: { initialRestaurant: "aristide", initialDate: "2026-10-08" },
  globals: { accent: "r2" },
});
