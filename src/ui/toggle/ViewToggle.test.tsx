import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { ViewToggle } from "@/ui/toggle/ViewToggle";

type View = "week" | "month";

const VIEWS = [
  { value: "week", label: "Semaine" },
  { value: "month", label: "Mois" },
] as const;

function CalendarView({ onChange = vi.fn() }: { onChange?: (view: View) => void }) {
  const [view, setView] = useState<View>("week");
  return (
    <ViewToggle
      aria-label="Affichage du calendrier"
      items={VIEWS}
      value={view}
      onValueChange={(next) => {
        onChange(next);
        setView(next);
      }}
      size="small"
    />
  );
}

describe("ViewToggle", () => {
  it("draws the whole check of the pressed segment when the shorter label is pressed", async () => {
    const { screen } = await renderWithProviders(
      <ViewToggle
        aria-label="Affichage du planning"
        items={[
          { value: "list", label: "Liste" },
          { value: "month", label: "Mois" },
        ]}
        value="month"
        onValueChange={vi.fn()}
        size="small"
      />,
    );
    const check = screen.getByRole("button", { name: "Mois" }).element().querySelector("svg");
    await expect
      .poll(() => check?.parentElement?.getBoundingClientRect().width)
      .toBeGreaterThanOrEqual(16);
  });

  it("is a named group of toggle buttons, the current view pressed", async () => {
    const { screen } = await renderWithProviders(<CalendarView />);
    await expect
      .element(screen.getByRole("group", { name: "Affichage du calendrier" }))
      .toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Semaine" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(screen.getByRole("button", { name: "Mois" }))
      .toHaveAttribute("aria-pressed", "false");
  });

  it("chooses another view with a click, and the chosen segment bounces once", async () => {
    const onChange = vi.fn();
    const { screen } = await renderWithProviders(<CalendarView onChange={onChange} />);
    const month = screen.getByRole("button", { name: "Mois" });
    await expect.element(month).not.toHaveAttribute("data-pop");
    await userEvent.click(month);
    expect(onChange).toHaveBeenCalledWith("month");
    await expect.element(month).toHaveAttribute("aria-pressed", "true");
    await expect.element(month).toHaveAttribute("data-pop");
    await expect
      .element(screen.getByRole("button", { name: "Semaine" }))
      .toHaveAttribute("aria-pressed", "false");
  });

  it("ignores a click on the pressed view: Base UI would empty the group", async () => {
    const onChange = vi.fn();
    const { screen } = await renderWithProviders(<CalendarView onChange={onChange} />);
    const week = screen.getByRole("button", { name: "Semaine" });
    await userEvent.click(week);
    await userEvent.click(week);
    expect(onChange).not.toHaveBeenCalled();
    await expect.element(week).toHaveAttribute("aria-pressed", "true");
  });

  it("puts each view in the Tab order; Enter and Space choose", async () => {
    const onChange = vi.fn();
    const { screen } = await renderWithProviders(<CalendarView onChange={onChange} />);
    const week = screen.getByRole("button", { name: "Semaine" });
    const month = screen.getByRole("button", { name: "Mois" });
    await userEvent.tab();
    await expect.element(week).toHaveFocus();
    await userEvent.tab();
    await expect.element(month).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(month).toHaveAttribute("aria-pressed", "true");
    await userEvent.tab({ shift: true });
    await expect.element(week).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect.element(week).toHaveAttribute("aria-pressed", "true");
    expect(onChange.mock.calls).toStrictEqual([["month"], ["week"]]);
  });

  it("leaves the arrow keys alone: no roving focus", async () => {
    const { screen } = await renderWithProviders(<CalendarView />);
    const week = screen.getByRole("button", { name: "Semaine" });
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(week).toHaveFocus();
    await expect.element(week).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: "Mois" }).element().getAttribute("tabindex"),
    ).not.toBe("-1");
  });
});
