import { useState } from "react";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import type { IsoDate } from "@/domain/paris";
import { TODAY } from "@/test/clock";
import { renderWithProviders } from "@/test/render";
import { MultiDateCalendar } from "@/ui/calendar/MultiDateCalendar";

const TAKEN = new Set(["2026-10-06"]);

const NONE: IsoDate[] = [];

function Calendar({ initial = NONE }: { initial?: IsoDate[] }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <p id="label">Jours</p>
      <MultiDateCalendar
        value={value}
        today={TODAY}
        isTaken={(iso) => TAKEN.has(iso)}
        labelledBy="label"
        onToggle={(iso) => {
          setValue(
            value.includes(iso) ? value.filter((chosen) => chosen !== iso) : [...value, iso],
          );
        }}
      />
    </>
  );
}

const day = (name: string) => page.getByRole("button", { name, exact: true });

describe("MultiDateCalendar", () => {
  it("is a group named by its label, a toggle button per day of the month, today marked", async () => {
    await renderWithProviders(<Calendar />);
    await expect.element(page.getByRole("group", { name: "Jours" })).toBeVisible();
    await expect.element(page.getByText("Octobre 2026")).toBeVisible();
    await expect.element(day("lundi 5 octobre 2026")).toHaveAttribute("aria-current", "date");
    await expect.element(day("lundi 5 octobre 2026")).toHaveAttribute("tabindex", "0");
    await expect.element(day("samedi 10 octobre 2026")).toHaveAttribute("data-weekend");
    await expect
      .element(day("mardi 6 octobre 2026, déjà pris"))
      .toHaveAttribute("aria-disabled", "true");
    await expect
      .element(day("jeudi 1er octobre 2026, passé"))
      .toHaveAttribute("aria-disabled", "true");
  });

  it("toggles a day on and off", async () => {
    await renderWithProviders(<Calendar />);
    await userEvent.click(day("mercredi 7 octobre 2026"));
    await expect.element(day("mercredi 7 octobre 2026")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(day("mercredi 7 octobre 2026"));
    await expect.element(day("mercredi 7 octobre 2026")).toHaveAttribute("aria-pressed", "false");
  });

  it("opens on the month of the first chosen day, which is its Tab stop", async () => {
    await renderWithProviders(<Calendar initial={["2026-12-03", "2026-11-12"]} />);
    await expect.element(page.getByText("Novembre 2026")).toBeVisible();
    await expect.element(day("jeudi 12 novembre 2026")).toHaveAttribute("tabindex", "0");
  });

  it("moves the focus with the keys, to the next month with Page Down", async () => {
    await renderWithProviders(<Calendar />);
    await userEvent.click(day("mercredi 7 octobre 2026"));
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(day("jeudi 8 octobre 2026")).toHaveFocus();
    await userEvent.keyboard("{End}");
    await expect.element(day("dimanche 11 octobre 2026")).toHaveFocus();
    await userEvent.keyboard("{PageDown}");
    await expect.element(page.getByText("Novembre 2026")).toBeVisible();
    await expect.element(day("mercredi 11 novembre 2026")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(day("mercredi 11 novembre 2026")).toHaveAttribute("aria-pressed", "true");
  });
});
