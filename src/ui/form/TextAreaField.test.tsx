import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

function MenuForm({ onSubmit }: { onSubmit: (menu: string) => void }) {
  const form = useAppForm({
    defaultValues: { menu: "" },
    validators: {
      onDynamic: ({ value }) =>
        value.menu.trim() === "" ? { fields: { menu: "Indiquez le menu du jour." } } : undefined,
    },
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

describe("TextAreaField", () => {
  it("is a text area tied to its label and its help", async () => {
    const { screen } = await renderWithProviders(<MenuForm onSubmit={vi.fn()} />);
    const menu = screen.getByRole("textbox", { name: "Menu du jour" });
    expect(menu.element().tagName).toBe("TEXTAREA");
    await expect.element(menu).toHaveAttribute("rows", "3");
    await expect.element(menu).toHaveAccessibleDescription("Un plat par ligne.");
    await expect.element(menu).not.toHaveAttribute("aria-invalid");
  });

  it("keeps the lines typed with Enter, which does not send the form", async () => {
    const sent: string[] = [];
    const { screen } = await renderWithProviders(
      <MenuForm
        onSubmit={(menu) => {
          sent.push(menu);
        }}
      />,
    );
    const menu = screen.getByRole("textbox", { name: "Menu du jour" });
    await userEvent.type(menu, "Velouté{Enter}Tarte fine");
    expect(sent).toStrictEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Ouvrir ce jour" }));
    await expect.poll(() => sent).toStrictEqual(["Velouté\nTarte fine"]);
  });

  it("shows its error on submit, then drops it once filled", async () => {
    const { screen } = await renderWithProviders(<MenuForm onSubmit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Ouvrir ce jour" }));
    const menu = screen.getByRole("textbox", { name: "Menu du jour" });
    await expect.element(menu).toHaveAttribute("aria-invalid", "true");
    await expect.element(menu).toHaveFocus();
    await expect.element(screen.getByText("Indiquez le menu du jour.")).toBeVisible();
    await userEvent.type(menu, "Velouté");
    await expect.element(menu).not.toHaveAttribute("aria-invalid");
  });
});
