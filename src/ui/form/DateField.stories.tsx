import { userEvent } from "storybook/test";

import { TODAY } from "@/test/clock";
import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

import preview from "../../../.storybook/preview";

// Days the restaurant already opened.
const OPEN_DAYS = new Set(["2026-10-06", "2026-10-09"]);

// « Date » of « Ouvrir un jour ».
function DateDemo({ initial }: { initial: string }) {
  const form = useAppForm({
    defaultValues: { date: initial },
    validators: {
      onDynamic: ({ value }) =>
        OPEN_DAYS.has(value.date) ? { fields: { date: "Ce jour est déjà ouvert." } } : undefined,
    },
  });
  return (
    <Form form={form}>
      <form.AppField name="date">
        {(field) => (
          <field.DateField
            label="Date"
            description="Le jour du service."
            placeholder="Choisir un jour"
            today={TODAY}
            isMarked={(iso) => OPEN_DAYS.has(iso)}
            accent="r1"
          />
        )}
      </form.AppField>
      <form.SubmitButton>Ouvrir ce jour</form.SubmitButton>
    </Form>
  );
}

const meta = preview.meta({
  component: DateDemo,
  args: { initial: "2026-10-08" },
  globals: { accent: "r1" },
});

export const Filled = meta.story();

/** No day chosen yet. */
export const Empty = meta.story({ args: { initial: "" } });

export const Error = meta.story({
  args: { initial: "2026-10-06" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Ouvrir ce jour" }));
  },
});
