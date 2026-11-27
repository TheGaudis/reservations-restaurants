import { BrandCard } from "@/features/shell/BrandCard";
import { RESTAURANTS } from "@/test/restaurants";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: BrandCard, args: { restaurants: RESTAURANTS } });

/** Top of the home page of a visitor: each restaurant in its colour, in a sentence. */
export const Default = meta.story();

/** Descriptions an admin wrote longer: two lines each on a phone. */
export const LongDescriptions = meta.story({
  args: {
    restaurants: RESTAURANTS.map((restaurant) => ({
      ...restaurant,
      description: `${restaurant.description} Ouvert les midis de la semaine, hors vacances scolaires, aux élèves, aux personnels et à leurs invités.`,
    })),
  },
});
