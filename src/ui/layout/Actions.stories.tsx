import { Button } from "@/ui/button/Button";
import { Actions } from "@/ui/layout/Actions";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: Actions });

/** A main action and a quiet one: stacked across the width on a phone, a row wider. */
export const MainAndQuiet = meta.story({
  args: {
    children: (
      <>
        <Button variant="primary">Réserver 1 place · 4,95 €</Button>
        <Button variant="ghost">Ajouter des invités ou une remarque</Button>
      </>
    ),
  },
});
