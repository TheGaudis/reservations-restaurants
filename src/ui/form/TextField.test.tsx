import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

interface Identity {
  name: string;
  contact: string;
}

function identityRules({ value }: { value: Identity }) {
  const fields: Partial<Record<keyof Identity, string>> = {};
  if (value.contact.trim() === "") {
    fields.contact = "Indiquez votre adresse email.";
  } else if (!EMAIL.test(value.contact.trim())) {
    fields.contact = "Vérifiez votre adresse email (ex. Ariele.gsell@exemple.fr).";
  }
  if (value.name.trim() === "") {
    fields.name = "Indiquez vos nom et prénom.";
  }
  return Object.keys(fields).length === 0 ? undefined : { fields };
}

function IdentityForm({ onSubmit }: { onSubmit: (value: Identity) => void }) {
  const form = useAppForm({
    defaultValues: { name: "", contact: "" } satisfies Identity,
    validators: { onDynamic: identityRules },
    onSubmit: ({ value }) => {
      onSubmit(value);
    },
  });
  return (
    <Form form={form} aria-label="Réservation">
      <form.AppField name="name">
        {(field) => <field.TextField label="Nom et prénom" autoComplete="name" />}
      </form.AppField>
      <form.AppField name="contact">
        {(field) => (
          <field.TextField
            label="Adresse email"
            description="Pour vous envoyer la confirmation."
            type="email"
            inputMode="email"
          />
        )}
      </form.AppField>
      <form.SubmitButton>Confirmer la réservation</form.SubmitButton>
    </Form>
  );
}

// The rules of a form, server refusals and `defaultValues`: `app-form.test.tsx`.
describe("TextField", () => {
  it("ties the label and the help to the input, without native constraints, and shows nothing while a first value is typed", async () => {
    const { screen } = await renderWithProviders(<IdentityForm onSubmit={vi.fn()} />);
    const contact = screen.getByRole("textbox", { name: "Adresse email" });
    await expect.element(contact).toHaveAccessibleDescription("Pour vous envoyer la confirmation.");
    await expect.element(contact).not.toHaveAttribute("required");
    await expect.element(contact).not.toHaveAttribute("pattern");
    await expect.element(contact).toHaveAttribute("type", "email");
    await expect.element(contact).toHaveAttribute("inputmode", "email");
    await userEvent.type(contact, "faux");
    expect(screen.container.querySelector('[aria-invalid="true"]')).toBeNull();
  });

  it("shows the error of a field once it loses the focus, and only of that field", async () => {
    const { screen } = await renderWithProviders(<IdentityForm onSubmit={vi.fn()} />);
    const name = screen.getByRole("textbox", { name: "Nom et prénom" });
    const contact = screen.getByRole("textbox", { name: "Adresse email" });
    await userEvent.type(contact, "faux");
    await userEvent.tab();
    await expect.element(contact).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(contact)
      .toHaveAccessibleDescription(
        "Vérifiez votre adresse email (ex. Ariele.gsell@exemple.fr). Pour vous envoyer la confirmation.",
      );
    // Empty, but never visited.
    await expect.element(name).not.toHaveAttribute("aria-invalid");

    // Left empty by the keyboard.
    await userEvent.click(name);
    await userEvent.tab();
    await expect.element(name).toHaveAccessibleDescription("Indiquez vos nom et prénom.");

    // Once shown, the message follows each change.
    await userEvent.fill(contact, "ariele@exemple.fr");
    await expect.element(contact).not.toHaveAttribute("aria-invalid");
  });

  it("does not block pasting", async () => {
    const { screen } = await renderWithProviders(<IdentityForm onSubmit={vi.fn()} />);
    const contact = screen.getByRole("textbox", { name: "Adresse email" });
    await userEvent.click(contact);
    const data = new DataTransfer();
    data.setData("text/plain", "ariele@exemple.fr");
    const event = new ClipboardEvent("paste", {
      clipboardData: data,
      bubbles: true,
      cancelable: true,
    });
    contact.element().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("describes a field in error by its error then its help, which is hidden, and focuses the first one in DOM order", async () => {
    const { screen } = await renderWithProviders(<IdentityForm onSubmit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Confirmer la réservation" }));
    const contact = screen.getByRole("textbox", { name: "Adresse email" });
    await expect.element(contact).toHaveAttribute("aria-invalid", "true");
    const ids = contact.element().getAttribute("aria-describedby")?.split(" ") ?? [];
    const texts = ids.map((id) => document.querySelector(`#${CSS.escape(id)}`)?.textContent);
    expect(texts).toStrictEqual([
      "Indiquez votre adresse email.",
      "Pour vous envoyer la confirmation.",
    ]);
    await expect.element(screen.getByText("Pour vous envoyer la confirmation.")).not.toBeVisible();
    // The rule of the contact comes first; the name comes first on the page.
    await expect.element(screen.getByRole("textbox", { name: "Nom et prénom" })).toHaveFocus();
  });

  it("keeps the message while the value stays invalid, changes it, drops it once valid", async () => {
    const { screen } = await renderWithProviders(<IdentityForm onSubmit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Confirmer la réservation" }));
    const contact = screen.getByRole("textbox", { name: "Adresse email" });
    await userEvent.type(contact, "ariele");
    await expect
      .element(contact)
      .toHaveAccessibleDescription(
        "Vérifiez votre adresse email (ex. Ariele.gsell@exemple.fr). Pour vous envoyer la confirmation.",
      );
    await userEvent.fill(contact, "ariele@exemple.fr");
    await expect.element(contact).not.toHaveAttribute("aria-invalid");
    await expect.element(screen.getByText("Pour vous envoyer la confirmation.")).toBeVisible();
  });
});
