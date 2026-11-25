import { userEvent } from "storybook/test";

import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

import preview from "../../../.storybook/preview";

// A password field without a visible label.
function LoginDemo() {
  const form = useAppForm({ defaultValues: { password: "" } });
  return (
    <Form form={form}>
      <form.AppField name="password">
        {(field) => (
          <field.PasswordField
            label="Mot de passe du compte"
            hideLabel
            placeholder="Mot de passe"
          />
        )}
      </form.AppField>
    </Form>
  );
}

const meta = preview.meta({ component: LoginDemo });

export const Hidden = meta.story();

export const Shown = meta.story({
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("Mot de passe du compte"), "secret");
    await userEvent.click(canvas.getByRole("button", { name: "Afficher le mot de passe" }));
  },
});
