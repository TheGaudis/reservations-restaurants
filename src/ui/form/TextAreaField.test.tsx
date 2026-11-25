import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

function MenuForm({ onSubmit }: { onSubmit: (menu: string) => void }) {
  const form = useAppForm({
    defaultValues: { menu: "" },
    onSubmit: ({ value }) => {
      onSubmit(value.menu);
    },
  });
  return (
    <Form form={form} aria-label="Ouvrir un jour">
      <form.AppField name="menu">
        {(field) => (
          <field.TextAreaField label="Menu du jour" description="Un plat par ligne." rows={3} />
        )}
      </form.AppField>
      <form.SubmitButton>Ouvrir ce jour</form.SubmitButton>
    </Form>
  );
}

// Labels, errors and focus are those of every field: `app-form.test.tsx`.
it("is a text area that keeps the lines typed with Enter, which does not send the form", async () => {
  const sent: string[] = [];
  const { screen } = await renderWithProviders(
    <MenuForm
      onSubmit={(menu) => {
        sent.push(menu);
      }}
    />,
  );
  const menu = screen.getByRole("textbox", { name: "Menu du jour" });
  expect(menu.element().tagName).toBe("TEXTAREA");
  await expect.element(menu).toHaveAccessibleDescription("Un plat par ligne.");
  await userEvent.type(menu, "Velouté{Enter}Tarte fine");
  expect(sent).toStrictEqual([]);
  await userEvent.click(screen.getByRole("button", { name: "Ouvrir ce jour" }));
  await expect.poll(() => sent).toStrictEqual(["Velouté\nTarte fine"]);
});
