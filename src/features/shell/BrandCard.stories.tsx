import { BrandCard } from "@/features/shell/BrandCard";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: BrandCard });

/** Top of the home page of a visitor. */
export const Default = meta.story({
  args: { restaurantNames: ["Aristide", "Restaurant Pédagogique"] },
});
