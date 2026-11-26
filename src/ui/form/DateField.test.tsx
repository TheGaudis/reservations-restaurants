import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import type { IsoDate } from "@/domain/paris";
import { TODAY } from "@/test/clock";
import { renderWithProviders } from "@/test/render";
import { useAppForm } from "@/ui/form/app-form";
import { Form } from "@/ui/form/Form";

const OPEN_DAYS = new Set(["2026-10-06"]);

function DayForm({
  onSubmit,
  initial = "2026-10-06",
}: {
  onSubmit: (date: IsoDate) => void;
  initial?: IsoDate;
}) {
  const form = useAppForm({
    defaultValues: { date: initial },
    validators: {
      onDynamic: ({ value }) =>
        OPEN_DAYS.has(value.date) ? { fields: { date: "Ce jour est déjà ouvert." } } : undefined,
    },
    onSubmit: ({ value }) => {
      onSubmit(value.date);
    },
  });
  return (
    <Form form={form} aria-label="Ouvrir un jour">
      <form.AppField name="date">
        {(field) => (
          <field.DateField
            label="Date"
            description="Le jour du service."
            placeholder="Choisir un jour"
            today={TODAY}
            isMarked={(iso) => OPEN_DAYS.has(iso)}
          />
        )}
      </form.AppField>
      <form.SubmitButton>Ouvrir ce jour</form.SubmitButton>
    </Form>
  );
}

describe("DateField", () => {
  it("is a button named by its label, described by the day of the field and its help", async () => {
    const { screen } = await renderWithProviders(<DayForm onSubmit={vi.fn()} />);
    const date = screen.getByRole("button", { name: "Date" });
    await expect
      .element(date)
      .toHaveAccessibleDescription("Le jour du service. mardi 6 octobre 2026");
    await expect.element(date).not.toHaveAttribute("aria-invalid");
  });

  it("says that no day is chosen yet, and opens the calendar on the month of today", async () => {
    const sent: IsoDate[] = [];
    const { screen } = await renderWithProviders(
      <DayForm
        initial=""
        onSubmit={(date) => {
          sent.push(date);
        }}
      />,
    );
    const date = screen.getByRole("button", { name: "Date" });
    await expect.element(date).toHaveTextContent("Choisir un jour");
    await userEvent.click(date);
    await expect.element(page.getByRole("dialog").getByText("Octobre 2026")).toBeVisible();
    await userEvent.click(
      page.getByRole("dialog").getByRole("button", { name: "jeudi 8 octobre 2026" }),
    );
    await expect.element(date).toHaveTextContent("jeudi 8 octobre 2026");
    await userEvent.click(screen.getByRole("button", { name: "Ouvrir ce jour" }));
    await expect.poll(() => sent).toStrictEqual(["2026-10-08"]);
  });

  it("shows the error of the field on submit and takes the focus", async () => {
    const { screen } = await renderWithProviders(<DayForm onSubmit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Ouvrir ce jour" }));
    const date = screen.getByRole("button", { name: "Date" });
    await expect.element(date).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(date)
      .toHaveAccessibleDescription(
        "Ce jour est déjà ouvert. Le jour du service. mardi 6 octobre 2026",
      );
    await expect.element(date).toHaveFocus();
    await expect.element(screen.getByText("Le jour du service.")).not.toBeVisible();
  });

  it("writes the day chosen in the calendar in the form, which clears the error", async () => {
    const sent: IsoDate[] = [];
    const { screen } = await renderWithProviders(
      <DayForm
        onSubmit={(date) => {
          sent.push(date);
        }}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Ouvrir ce jour" }));
    const date = screen.getByRole("button", { name: "Date" });
    await userEvent.click(date);
    await userEvent.click(
      page.getByRole("dialog").getByRole("button", { name: "jeudi 8 octobre 2026" }),
    );
    await expect.element(date).not.toHaveAttribute("aria-invalid");
    await expect.element(date).toHaveTextContent("jeudi 8 octobre 2026");
    await userEvent.click(screen.getByRole("button", { name: "Ouvrir ce jour" }));
    await expect.poll(() => sent).toStrictEqual(["2026-10-08"]);
  });
});
