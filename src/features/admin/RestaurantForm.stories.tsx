import { RestaurantForm } from "@/features/admin/RestaurantForm";
import { RESTAURANTS } from "@/test/restaurants";

import preview from "../../../.storybook/preview";

const [aristide] = RESTAURANTS;
if (aristide === undefined) throw new Error("No restaurant to show");

const meta = preview.meta({
  component: RestaurantForm,
  args: { restaurant: aristide, onSubmit: () => Promise.resolve(null) },
});

/** A restaurant as it stands: its name, its description and its three default prices. */
export const Restaurant = meta.story();
