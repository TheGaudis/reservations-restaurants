import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import type { OpenDayRefusal } from "@/features/staff/open-day-errors";
import type { OpenDayInput } from "@/features/staff/open-day-rules";
import { OpenMenuForm } from "@/features/staff/OpenMenuForm";
import { TEST_NOW, TODAY } from "@/test/clock";
import { renderWithProviders } from "@/test/render";
import { RESTAURANTS } from "@/test/restaurants";

const OPEN_DAYS = new Set(["2026-10-06"]);

interface Options {
  initialRestaurant?: string | null;
  initialDate?: string;
  onSubmit?: (day: OpenDayInput) => Promise<OpenDayRefusal | null>;
}

async function renderForm({
  initialRestaurant = "pedagogique",
  initialDate = "2026-10-08",
  onSubmit,
}: Options = {}) {
  const sent: OpenDayInput[] = [];
  const { screen } = await renderWithProviders(
    <OpenMenuForm
      restaurants={RESTAURANTS}
      initialRestaurant={initialRestaurant}
      today={TODAY}
      now={TEST_NOW}
      initialDate={initialDate}
      isOpen={(restaurant, iso) => restaurant === "pedagogique" && OPEN_DAYS.has(iso)}
      onSubmit={
        onSubmit ??
        ((day) => {
          sent.push(day);
          return Promise.resolve(null);
        })
      }
    />,
    { accent: "r1" },
  );
  return { screen, sent };
}

const date = () => page.getByRole("button", { name: "Date", exact: true });
const cutoffDay = () => page.getByRole("button", { name: "Jour", exact: true });
const cutoffTime = () => page.getByLabelText("Heure");
const menu = () => page.getByRole("textbox", { name: "Menu du jour" });
const capacity = () => page.getByRole("textbox", { name: "Nombre de couverts disponibles" });
const submit = () => page.getByRole("button", { name: "Ouvrir ce jour" });

/** Opens the calendar of a date field and chooses the day named `name`. */
async function choose(field: ReturnType<typeof date>, name: string) {
  await userEvent.click(field);
  await userEvent.click(page.getByRole("dialog").getByRole("button", { name, exact: true }));
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
}

describe("OpenMenuForm", () => {
  it("starts on the day offered, bookings closing at 10:00 that day, with the prices of the restaurant", async () => {
    const { screen } = await renderForm();
    await expect.element(date()).toHaveTextContent("jeudi 8 octobre 2026");
    await expect.element(cutoffDay()).toHaveTextContent("jeudi 8 octobre 2026");
    await expect.element(cutoffTime()).toHaveValue("10:00");
    await expect.element(menu()).toHaveValue("");
    await expect.element(capacity()).toHaveValue("");
    for (const price of ["4,95 €", "6,10 €", "9,90 €"]) {
      await expect.element(screen.getByText(price)).toBeVisible();
    }
    await expect.element(screen.getByText(/Un administrateur peut les modifier/u)).toBeVisible();
    await expect.element(screen.getByText(/Ce moment est déjà passé/u)).not.toBeInTheDocument();
  });

  it("offers no autofill for its free texts, and a numeric keyboard for the seats", async () => {
    await renderForm();
    await expect.element(menu()).toHaveAttribute("autocomplete", "off");
    for (const field of [
      page.getByRole("textbox", { name: "Thème du jour (optionnel)" }),
      page.getByRole("textbox", { name: "Note (optionnelle)" }),
      cutoffTime(),
    ]) {
      await expect.element(field).toHaveAttribute("autocomplete", "off");
      await expect.element(field).toHaveAttribute("enterkeyhint", "done");
    }
    await expect.element(capacity()).toHaveAttribute("inputmode", "numeric");
    await expect.element(capacity()).toHaveAttribute("type", "text");
    await expect.element(capacity()).toHaveAttribute("enterkeyhint", "done");
  });

  it("moves the day the bookings close with the date, whatever the time, until that day is chosen", async () => {
    await renderForm();
    await userEvent.fill(cutoffTime(), "09:15");
    await choose(date(), "vendredi 9 octobre 2026");
    await expect.element(date()).toHaveTextContent("vendredi 9 octobre 2026");
    await expect.element(cutoffDay()).toHaveTextContent("vendredi 9 octobre 2026");
    await expect.element(cutoffTime()).toHaveValue("09:15");

    await choose(cutoffDay(), "jeudi 8 octobre 2026");
    await choose(date(), "lundi 12 octobre 2026");
    await expect.element(date()).toHaveTextContent("lundi 12 octobre 2026");
    await expect.element(cutoffDay()).toHaveTextContent("jeudi 8 octobre 2026");
  });

  it("marks the days already open in the calendar of the date only", async () => {
    await renderForm();
    await userEvent.click(date());
    await expect
      .element(
        page.getByRole("dialog").getByRole("button", { name: "mardi 6 octobre 2026, déjà ouvert" }),
      )
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(cutoffDay());
    await expect
      .element(
        page.getByRole("dialog").getByRole("button", { name: "mardi 6 octobre 2026", exact: true }),
      )
      .toBeVisible();
    await expect.element(page.getByRole("dialog").getByText("déjà ouvert")).not.toBeInTheDocument();
  });

  it("says so when the bookings would already be closed, and still opens the day", async () => {
    const { screen, sent } = await renderForm({ initialDate: TODAY });
    const warning = screen.getByText(
      "Ce moment est déjà passé : seule l'équipe pourra ajouter des réservations à ce jour.",
    );
    await expect.element(warning).not.toBeInTheDocument();
    // TEST_NOW is 9:30.
    await userEvent.fill(cutoffTime(), "09:00");
    await expect.element(warning).toBeVisible();
    await userEvent.fill(menu(), "Velouté");
    await userEvent.fill(capacity(), "12");
    await userEvent.click(submit());
    await expect.poll(() => sent).toHaveLength(1);
    expect(sent[0]?.closesAt).toBe(Date.parse("2026-10-05T07:00:00.000Z"));
  });

  it("refuses an empty form field by field, and sends nothing", async () => {
    const { screen, sent } = await renderForm({ initialDate: "2026-10-06" });
    await userEvent.clear(cutoffTime());
    await userEvent.click(submit());
    await expect
      .element(date())
      .toHaveAccessibleDescription(
        "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour. mardi 6 octobre 2026",
      );
    await expect.element(date()).toHaveFocus();
    await expect.element(menu()).toHaveAccessibleDescription("Indiquez le menu du jour.");
    await expect
      .element(capacity())
      .toHaveAccessibleDescription("Indiquez un nombre de couverts supérieur à 0.");
    await expect.element(screen.getByText("Indiquez une heure (ex. 10:00).")).toBeVisible();
    expect(sent).toStrictEqual([]);

    await choose(date(), "mercredi 7 octobre 2026");
    await expect.element(date()).not.toHaveAttribute("aria-invalid");
  });

  it("refuses a cutoff after the day of the service", async () => {
    const { sent } = await renderForm();
    await userEvent.fill(menu(), "Velouté");
    await userEvent.fill(capacity(), "12");
    await choose(cutoffDay(), "vendredi 9 octobre 2026");
    await userEvent.click(submit());
    await expect
      .element(cutoffDay())
      .toHaveAccessibleDescription(
        "Choisissez le jour du service ou un jour qui le précède. vendredi 9 octobre 2026",
      );
    expect(sent).toStrictEqual([]);
  });

  it("sends the day, texts trimmed and the cutoff as an instant", async () => {
    const { sent } = await renderForm();
    await userEvent.fill(menu(), " Velouté de potimarron\nTarte fine ");
    await userEvent.fill(
      page.getByRole("textbox", { name: "Thème du jour (optionnel)" }),
      "Automne",
    );
    await userEvent.fill(
      page.getByRole("textbox", { name: "Note (optionnelle)" }),
      "Service à 12 h 15",
    );
    await userEvent.fill(capacity(), "30");
    await choose(cutoffDay(), "mercredi 7 octobre 2026");
    await userEvent.fill(cutoffTime(), "18:30");
    await userEvent.click(submit());
    await expect
      .poll(() => sent)
      .toStrictEqual([
        {
          restaurant: "pedagogique",
          date: "2026-10-08",
          menu: "Velouté de potimarron\nTarte fine",
          theme: "Automne",
          note: "Service à 12 h 15",
          capacity: 30,
          closesAt: Date.parse("2026-10-07T16:30:00.000Z"),
        },
      ]);
  });

  it("shows a refusal of the server about a field under that field, until the field changes", async () => {
    const onSubmit = vi.fn<(day: OpenDayInput) => Promise<OpenDayRefusal | null>>();
    onSubmit.mockResolvedValue("alreadyOpen");
    await renderForm({ onSubmit });
    await userEvent.fill(menu(), "Velouté");
    await userEvent.fill(capacity(), "12");
    await userEvent.click(submit());
    await expect
      .element(date())
      .toHaveAccessibleDescription(
        "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour. jeudi 8 octobre 2026",
      );
    await expect.element(date()).toHaveFocus();
    await expect.element(submit()).not.toHaveAttribute("aria-busy");

    await choose(date(), "vendredi 9 octobre 2026");
    await expect.element(date()).not.toHaveAttribute("aria-invalid");
  });

  it("asks for the restaurant when none was chosen, and shows its prices once chosen", async () => {
    const { screen, sent } = await renderForm({
      initialRestaurant: null,
      initialDate: "2026-10-06",
    });
    await expect.element(screen.getByText("4,95 €")).not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Choisissez le restaurant pour voir ses tarifs."))
      .toBeVisible();
    await userEvent.fill(menu(), "Velouté");
    await userEvent.fill(capacity(), "12");
    await userEvent.click(submit());
    await expect.element(screen.getByText("Choisissez le restaurant.")).toBeVisible();
    expect(sent).toStrictEqual([]);

    // 6 October is open at the Restaurant Pédagogique only.
    await userEvent.click(page.getByRole("radio", { name: "Restaurant Pédagogique" }));
    await expect
      .element(
        screen.getByText("Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour."),
      )
      .toBeVisible();
    await userEvent.click(page.getByRole("radio", { name: "Aristide" }));
    await expect.element(screen.getByText("4,95 €")).toBeVisible();
    await userEvent.click(submit());
    await expect
      .poll(() => sent.map((day) => [day.restaurant, day.date]))
      .toStrictEqual([["aristide", "2026-10-06"]]);
  });

  it("shows a refusal about no field above the button", async () => {
    await renderForm({ onSubmit: () => Promise.resolve("forbidden") });
    await userEvent.fill(menu(), "Velouté");
    await userEvent.fill(capacity(), "12");
    await userEvent.click(submit());
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Votre compte n'a plus le droit d'ouvrir un jour.");
  });
});
