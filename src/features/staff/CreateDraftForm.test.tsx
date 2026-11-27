import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { CreateDraftForm } from "@/features/staff/CreateDraftForm";
import type { DraftRefusal } from "@/features/staff/open-day-errors";
import type { DraftInput } from "@/features/staff/open-day-rules";
import { TODAY } from "@/test/clock";
import { renderWithProviders } from "@/test/render";
import { RESTAURANTS } from "@/test/restaurants";

/** Days each restaurant already has, a draft or not. */
const TAKEN: Record<string, Set<string>> = {
  pedagogique: new Set(["2026-10-06"]),
  aristide: new Set(["2026-10-08"]),
};

interface Options {
  initialRestaurant?: string | null;
  initialDates?: string[];
  onSubmit?: (drafts: DraftInput) => Promise<DraftRefusal | null>;
}

async function renderForm({
  initialRestaurant = "pedagogique",
  initialDates = [],
  onSubmit,
}: Options = {}) {
  const sent: DraftInput[] = [];
  await renderWithProviders(
    <CreateDraftForm
      restaurants={RESTAURANTS}
      initialRestaurant={initialRestaurant}
      today={TODAY}
      initialDates={initialDates}
      isOpen={(restaurant, iso) => TAKEN[restaurant]?.has(iso) === true}
      onSubmit={
        onSubmit ??
        ((drafts) => {
          sent.push(drafts);
          return Promise.resolve(null);
        })
      }
    />,
    { accent: "r1" },
  );
  return { sent };
}

const calendar = () => page.getByRole("group", { name: "Jours" });
const day = (name: string) => calendar().getByRole("button", { name, exact: true });
const takeaway = () => page.getByRole("radio", { name: "Plats à emporter" });

describe("CreateDraftForm", () => {
  it("asks the restaurant and the days, and says each day stays hidden until published", async () => {
    await renderForm();
    await expect.element(page.getByText("Aucun jour choisi.")).toBeVisible();
    await expect
      .element(page.getByText(/créé en brouillon : invisible pour les usagers/u))
      .toBeVisible();
    await expect.element(page.getByRole("textbox")).not.toBeInTheDocument();
    await expect.element(takeaway()).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Créer le brouillon" })).toBeVisible();
  });

  it("refuses an empty form field by field, and sends nothing", async () => {
    const { sent } = await renderForm({ initialRestaurant: null });
    await userEvent.click(page.getByRole("button", { name: "Créer le brouillon" }));
    await expect.element(page.getByText("Choisissez le restaurant.")).toBeVisible();
    await expect.element(calendar()).toHaveAccessibleDescription("Choisissez au moins un jour.");
    expect(sent).toStrictEqual([]);
  });

  it("disables past days and those the restaurant already has, and keeps weekends", async () => {
    await renderForm();
    await expect
      .element(day("vendredi 2 octobre 2026, passé"))
      .toHaveAttribute("aria-disabled", "true");
    await expect
      .element(day("mardi 6 octobre 2026, déjà pris"))
      .toHaveAttribute("aria-disabled", "true");
    await userEvent.click(day("mardi 6 octobre 2026, déjà pris"), { force: true });
    await expect
      .element(day("mardi 6 octobre 2026, déjà pris"))
      .toHaveAttribute("aria-pressed", "false");
    await userEvent.click(day("samedi 10 octobre 2026"));
    await expect.element(day("samedi 10 octobre 2026")).toHaveAttribute("aria-pressed", "true");
  });

  it("picks several days, lists them in date order, removes one, and sends them", async () => {
    const { sent } = await renderForm();
    await userEvent.click(day("jeudi 8 octobre 2026"));
    await userEvent.click(day("mercredi 7 octobre 2026"));
    await userEvent.click(page.getByRole("button", { name: "Mois suivant" }));
    await userEvent.click(day("mardi 3 novembre 2026"));
    await expect.element(page.getByText("3 jours :")).toBeVisible();
    await expect.element(page.getByRole("listitem").nth(0)).toHaveTextContent("mer. 7 oct.");
    await userEvent.click(page.getByRole("button", { name: "Retirer le jeudi 8 octobre 2026" }));
    await expect.element(page.getByText("2 jours :")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Créer 2 brouillons" }));
    await expect
      .poll(() => sent)
      .toStrictEqual([
        { restaurant: "pedagogique", dates: ["2026-10-07", "2026-11-03"], mode: "menu" },
      ]);
  });

  it("moves through the days with the keyboard, into the next month", async () => {
    await renderForm({ initialDates: ["2026-10-30"] });
    await userEvent.click(day("vendredi 30 octobre 2026"));
    await userEvent.click(day("vendredi 30 octobre 2026"));
    await expect.element(day("vendredi 30 octobre 2026")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(day("vendredi 6 novembre 2026")).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect.element(day("vendredi 6 novembre 2026")).toHaveAttribute("aria-pressed", "true");
  });

  it("drops the days the new restaurant already has when the restaurant changes", async () => {
    await renderForm({ initialDates: ["2026-10-07", "2026-10-08"] });
    await expect.element(page.getByText("2 jours :")).toBeVisible();
    await userEvent.click(page.getByRole("radio", { name: "Aristide" }));
    await expect.element(page.getByText("1 jour :")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Retirer le mercredi 7 octobre 2026" }))
      .toBeVisible();
  });

  it("offers a takeaway day at Aristide, and goes back to a menu for the other restaurant", async () => {
    const { sent } = await renderForm({
      initialRestaurant: "aristide",
      initialDates: ["2026-10-09"],
    });
    await userEvent.click(takeaway());
    await userEvent.click(page.getByRole("button", { name: "Créer le brouillon" }));
    await expect
      .poll(() => sent)
      .toStrictEqual([{ restaurant: "aristide", dates: ["2026-10-09"], mode: "items" }]);
    await userEvent.click(page.getByRole("radio", { name: "Restaurant Pédagogique" }));
    await expect.element(takeaway()).not.toBeInTheDocument();
    await userEvent.click(page.getByRole("radio", { name: "Aristide" }));
    await expect.element(page.getByRole("radio", { name: "Menu sur place" })).toBeChecked();
  });

  it("names under the calendar the days the server refused", async () => {
    const onSubmit = vi.fn<(drafts: DraftInput) => Promise<DraftRefusal | null>>();
    onSubmit.mockResolvedValue({
      code: "datesRefused",
      dates: [
        { date: "2026-10-08", reason: "alreadyOpen" },
        { date: "2026-10-09", reason: "alreadyOpen" },
      ],
    });
    await renderForm({ initialDates: ["2026-10-07", "2026-10-08", "2026-10-09"], onSubmit });
    await userEvent.click(page.getByRole("button", { name: "Créer 3 brouillons" }));
    await expect
      .element(calendar())
      .toHaveAccessibleDescription(
        "Ce restaurant a déjà un service ces jours-là (jeu. 8 oct. et ven. 9 oct.) : retirez-les.",
      );
  });

  it("shows a refusal about no field above the button", async () => {
    await renderForm({
      initialDates: ["2026-10-08"],
      onSubmit: () => Promise.resolve({ code: "forbidden", dates: [] }),
    });
    await userEvent.click(page.getByRole("button", { name: "Créer le brouillon" }));
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Votre compte n'a plus le droit d'ouvrir un jour.");
  });
});
