import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

function PasswordForm() {
  const form = useAppForm({ defaultValues: { password: "" } });
  return (
    <Form form={form}>
      <form.AppField name="password">
        {(field) => (
          <field.PasswordField label="Mot de passe" hideLabel placeholder="Mot de passe" />
        )}
      </form.AppField>
    </Form>
  );
}

it("hides the password, and shows it with the eye button, whose name follows", async () => {
  const { screen } = await renderWithProviders(<PasswordForm />);
  const input = screen.getByLabelText("Mot de passe", { exact: true });
  await expect.element(input).toHaveAttribute("type", "password");
  await expect.element(input).toHaveAttribute("autocomplete", "current-password");
  await userEvent.type(input, "secret");
  await userEvent.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
  await expect.element(input).toHaveAttribute("type", "text");
  await expect.element(input).toHaveValue("secret");
  await userEvent.click(screen.getByRole("button", { name: "Masquer le mot de passe" }));
  await expect.element(input).toHaveAttribute("type", "password");
});
