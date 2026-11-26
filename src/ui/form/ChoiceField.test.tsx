import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

const OPTIONS = [
  { value: "", label: "Aucun" },
  { value: "onions", label: "Oignons" },
  { value: "coriander", label: "Coriandre" },
];

function ChoiceForm({ pick }: { pick: "one" | "several" }) {
  const choices: string[] = [];
  const form = useAppForm({ defaultValues: { choices } });
  return (
    <Form form={form}>
      <form.AppField name="choices">
        {(field) => (
          <field.ChoiceField
            legend="Sans"
            options={pick === "one" ? OPTIONS : OPTIONS.slice(1)}
            pick={pick}
          />
        )}
      </form.AppField>
      <form.Subscribe selector={(state) => state.values.choices.join(",")}>
        {(chosen) => <output>{chosen}</output>}
      </form.Subscribe>
    </Form>
  );
}

describe("ChoiceField", () => {
  it("takes one choice as radios, and the empty option clears it", async () => {
    const { screen } = await renderWithProviders(<ChoiceForm pick="one" />);
    await expect.element(screen.getByRole("radiogroup", { name: "Sans" })).toBeVisible();
    await expect.element(screen.getByRole("radio", { name: "Aucun" })).toBeChecked();
    await userEvent.click(screen.getByText("Coriandre"));
    await expect.element(screen.getByRole("radio", { name: "Coriandre" })).toBeChecked();
    expect(screen.container.querySelector("output")?.textContent).toBe("coriander");
    await userEvent.click(screen.getByText("Aucun"));
    expect(screen.container.querySelector("output")?.textContent).toBe("");
  });

  it("takes several choices as check boxes, in the order of the options", async () => {
    const { screen } = await renderWithProviders(<ChoiceForm pick="several" />);
    await userEvent.click(screen.getByText("Coriandre"));
    await userEvent.click(screen.getByRole("checkbox", { name: "Oignons" }));
    await expect.element(screen.getByRole("checkbox", { name: "Oignons" })).toBeChecked();
    expect(screen.container.querySelector("output")?.textContent).toBe("onions,coriander");
    await userEvent.click(screen.getByText("Oignons"));
    expect(screen.container.querySelector("output")?.textContent).toBe("coriander");
  });
});
