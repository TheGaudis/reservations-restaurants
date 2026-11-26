import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { CreateDraftForm } from "@/features/staff/CreateDraftForm";
import type { OpenDayRefusal } from "@/features/staff/open-day-errors";
import type { DraftInput } from "@/features/staff/open-day-rules";
import { TODAY } from "@/test/clock";
import { renderWithProviders } from "@/test/render";
import { RESTAURANTS } from "@/test/restaurants";

/** Days the Restaurant Pédagogique already has, a draft or not. */
const TAKEN = new Set(["2026-10-06"]);

interface Options {
  initialRestaurant?: string | null;
  initialDate?: string;
  onSubmit?: (draft: DraftInput) => Promise<OpenDayRefusal | null>;
}

async function renderForm({
  initialRestaurant = "pedagogique",
  initialDate = "",
  onSubmit,
}: Options = {}) {
  const sent: DraftInput[] = [];
  await renderWithProviders(
    <CreateDraftForm
      restaurants={RESTAURANTS}
      initialRestaurant={initialRestaurant}
      today={TODAY}
      initialDate={initialDate}
      isOpen={(restaurant, iso) => restaurant === "pedagogique" && TAKEN.has(iso)}
      onSubmit={
        onSubmit ??
        ((draft) => {
          sent.push(draft);
          return Promise.resolve(null);
        })
      }
    />,
    { accent: "r1" },
  );
  return { sent };
}

const date = () => page.getByRole("button", { name: "Date", exact: true });
const submit = () => page.getByRole("button", { name: "Créer le brouillon" });
const takeaway = () => page.getByRole("radio", { name: "Plats à emporter" });

/** Opens the calendar of the date and chooses the day named `name`. */
async function choose(name: string) {
  await userEvent.click(date());
  await userEvent.click(page.getByRole("dialog").getByRole("button", { name, exact: true }));
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
}

describe("CreateDraftForm", () => {
  it("asks only the restaurant and the day, and says the day stays hidden until published", async () => {
    await renderForm();
    await expect.element(date()).toHaveTextContent("Choisir le jour");
    await expect
      .element(page.getByText(/créé en brouillon : invisible pour les usagers/u))
      .toBeVisible();
    await expect.element(page.getByRole("textbox")).not.toBeInTheDocument();
    await expect.element(takeaway()).not.toBeInTheDocument();
  });

  it("refuses an empty form field by field, and sends nothing", async () => {
    const { sent } = await renderForm({ initialRestaurant: null });
    await userEvent.click(submit());
    await expect.element(page.getByText("Choisissez le restaurant.")).toBeVisible();
    await expect
      .element(date())
      .toHaveAccessibleDescription("Choisissez le jour du service. Choisir le jour");
    expect(sent).toStrictEqual([]);
  });

  it("marks the days the restaurant already has, and refuses one of them", async () => {
    const { sent } = await renderForm();
    await userEvent.click(date());
    await expect
      .element(
        page.getByRole("dialog").getByRole("button", { name: "mardi 6 octobre 2026, déjà ouvert" }),
      )
      .toBeVisible();
    await userEvent.click(
      page.getByRole("dialog").getByRole("button", { name: "mardi 6 octobre 2026, déjà ouvert" }),
    );
    await userEvent.click(submit());
    await expect
      .element(date())
      .toHaveAccessibleDescription(
        "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour. mardi 6 octobre 2026",
      );
    expect(sent).toStrictEqual([]);
  });

  it("sends the restaurant, the day and a menu", async () => {
    const { sent } = await renderForm();
    await choose("jeudi 8 octobre 2026");
    await userEvent.click(submit());
    await expect
      .poll(() => sent)
      .toStrictEqual([{ restaurant: "pedagogique", date: "2026-10-08", mode: "menu" }]);
  });

  it("offers a takeaway day at Aristide, and goes back to a menu for the other restaurant", async () => {
    const { sent } = await renderForm({ initialRestaurant: "aristide", initialDate: "2026-10-08" });
    await userEvent.click(takeaway());
    await userEvent.click(submit());
    await expect
      .poll(() => sent)
      .toStrictEqual([{ restaurant: "aristide", date: "2026-10-08", mode: "items" }]);
    await userEvent.click(page.getByRole("radio", { name: "Restaurant Pédagogique" }));
    await expect.element(takeaway()).not.toBeInTheDocument();
    await userEvent.click(page.getByRole("radio", { name: "Aristide" }));
    await expect.element(page.getByRole("radio", { name: "Menu sur place" })).toBeChecked();
  });

  it("shows a refusal of the server about the day under the date", async () => {
    const onSubmit = vi.fn<(draft: DraftInput) => Promise<OpenDayRefusal | null>>();
    onSubmit.mockResolvedValue("alreadyOpen");
    await renderForm({ initialDate: "2026-10-08", onSubmit });
    await userEvent.click(submit());
    await expect
      .element(date())
      .toHaveAccessibleDescription(
        "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour. jeudi 8 octobre 2026",
      );
  });

  it("shows a refusal about no field above the button", async () => {
    await renderForm({ initialDate: "2026-10-08", onSubmit: () => Promise.resolve("forbidden") });
    await userEvent.click(submit());
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Votre compte n'a plus le droit d'ouvrir un jour.");
  });
});
