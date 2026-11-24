import { userEvent } from "storybook/test";

import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

import preview from "../../../.storybook/preview";

// « Menu du jour » of « Ouvrir un jour », required.
function MenuDemo({ initial }: { initial: string }) {
  const form = useAppForm({
    defaultValues: { menu: initial },
    validators: {
      onDynamic: ({ value }) =>
        value.menu.trim() === "" ? { fields: { menu: "Indiquez le menu du jour." } } : undefined,
    },
  });
  return (
    <Form form={form}>
      <form.AppField name="menu">
        {(field) => (
          <field.TextAreaField
            label="Menu du jour"
            description="Un plat par ligne."
            placeholder="Ex. velouté de potimarron"
          />
        )}
      </form.AppField>
      <form.SubmitButton>Ouvrir ce jour</form.SubmitButton>
    </Form>
  );
}

const meta = preview.meta({
  component: MenuDemo,
  args: { initial: "" },
  globals: { accent: "r1" },
});

export const Empty = meta.story();

export const Filled = meta.story({
  args: { initial: "Velouté de potimarron\nSuprême de volaille\nTarte fine aux pommes" },
});

export const Error = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Ouvrir ce jour" }));
  },
});
