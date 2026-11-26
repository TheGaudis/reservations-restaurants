import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

import preview from "../../../.storybook/preview";

const FILLINGS = [
  { value: "fries", label: "Frites" },
  { value: "salad", label: "Salade verte" },
];
const WITHOUT = [
  { value: "onions", label: "Oignons" },
  { value: "coriander", label: "Coriandre" },
];

// « Garniture » of a dish: one choice; « Sans »: any of them.
interface ChoiceDemoProps {
  pick: "one" | "several";
  chosen: string[];
}

const DEFAULTS: ChoiceDemoProps = { pick: "one", chosen: [] };

function ChoiceDemo({ pick, chosen }: ChoiceDemoProps) {
  const form = useAppForm({ defaultValues: { choices: chosen } });
  return (
    <Form form={form}>
      <form.AppField name="choices">
        {(field) => (
          <field.ChoiceField
            legend={pick === "one" ? "Garniture, 1 au choix" : "Sans, au choix"}
            options={pick === "one" ? FILLINGS : WITHOUT}
            pick={pick}
          />
        )}
      </form.AppField>
    </Form>
  );
}

const meta = preview.meta({
  component: ChoiceDemo,
  args: DEFAULTS,
  globals: { accent: "r2" },
});

export const OneEmpty = meta.story();

export const OneChosen = meta.story({ args: { chosen: ["salad"] } });

export const SeveralChosen = meta.story({ args: { pick: "several", chosen: ["coriander"] } });
