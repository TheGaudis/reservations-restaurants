import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import type { Restaurant } from "@/features/restaurants/restaurant-query";
import type { MenuService } from "@/features/services/services-query";
import type { OpenDayRefusal } from "@/features/staff/open-day-errors";
import type { OpenDayInput } from "@/features/staff/open-day-rules";
import { OpenMenuForm } from "@/features/staff/OpenMenuForm";
import { TEST_NOW, TODAY } from "@/test/clock";
import { renderWithProviders } from "@/test/render";
import { RESTAURANTS } from "@/test/restaurants";
import { aristideService, menuService } from "@/test/services";

// Aristide's prices differ, so that choosing a restaurant visibly changes them.
const PEDAGOGIQUE = RESTAURANTS.filter((restaurant) => restaurant.slug === "pedagogique");
const RESTAURANTS_SHOWN: Restaurant[] = [
  {
    slug: "aristide",
    name: "Aristide",
    description: "",
    defaultPrices: { student: 400, staff: 550, external: 800 },
    modes: ["menu", "items"],
  },
  ...PEDAGOGIQUE,
];

const OPEN_DAYS = new Set(["2026-10-06"]);

/** Past days, most recent first: the Restaurant Pédagogique opened with 24 seats, Aristide with 18. */
const PAST: MenuService[] = [
  {
    ...menuService(10, "2026-10-01"),
    theme: "Bretagne",
    note: "Service à 12 h 15",
    detail: { ...menuService().detail, menu: "Galettes, far breton", capacity: 24 },
  },
  {
    ...aristideService(),
    date: "2026-09-30",
    detail: { ...aristideService().detail, capacity: 18 },
  },
  menuService(10, "2026-09-29"),
];

interface Options {
  initialRestaurant?: string | null;
  initialDate?: string;
  onSubmit?: (day: OpenDayInput) => Promise<OpenDayRefusal | null>;
}

async function renderForm({
  initialRestaurant = "pedagogique",
  initialDate = "",
  onSubmit,
}: Options = {}) {
  const sent: OpenDayInput[] = [];
  const { screen } = await renderWithProviders(
    <OpenMenuForm
      restaurants={RESTAURANTS_SHOWN}
      initialRestaurant={initialRestaurant}
      today={TODAY}
      now={TEST_NOW}
      initialDate={initialDate}
      isOpen={(restaurant, iso) => restaurant === "pedagogique" && OPEN_DAYS.has(iso)}
      usualCapacity={(restaurant) =>
        PAST.find((service) => service.restaurant === restaurant)?.detail.capacity ?? null
      }
      pastServices={PAST}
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
const theme = () => page.getByRole("textbox", { name: "Thème du jour (optionnel)" });
const note = () => page.getByRole("textbox", { name: "Note (optionnelle)" });
const capacity = () => page.getByRole("textbox", { name: "Nombre de couverts disponibles" });
const price = (name: "Élève" | "Personnel" | "Extérieur") =>
  page.getByRole("textbox", { name, exact: true });
const submit = () => page.getByRole("button", { name: "Ouvrir ce jour" });

/** Opens the calendar of a date field and chooses the day named `name`. */
async function choose(field: ReturnType<typeof date>, name: string) {
  await userEvent.click(field);
  await userEvent.click(page.getByRole("dialog").getByRole("button", { name, exact: true }));
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
}

/** Fills what a day needs besides its date. */
async function fillMenu() {
  await userEvent.fill(menu(), "Velouté");
}

describe("OpenMenuForm", () => {
  it("starts without a day or a menu, with the seats and prices the restaurant usually opens with", async () => {
    await renderForm();
    await expect.element(date()).toHaveTextContent("Choisir le jour");
    await expect.element(cutoffDay()).toHaveTextContent("Le jour du service");
    await expect.element(cutoffTime()).toHaveValue("10:00");
    await expect.element(menu()).toHaveValue("");
    await expect.element(capacity()).toHaveValue("24");
    await expect.element(price("Élève")).toHaveValue("4,95");
    await expect.element(price("Personnel")).toHaveValue("6,10");
    await expect.element(price("Extérieur")).toHaveValue("9,90");
    await expect.element(page.getByText(/Ce moment est déjà passé/u)).not.toBeInTheDocument();
  });

  it("offers no autofill for its free texts, and numeric keyboards for the seats and the prices", async () => {
    await renderForm();
    await expect.element(menu()).toHaveAttribute("autocomplete", "off");
    for (const field of [theme(), note(), cutoffTime()]) {
      await expect.element(field).toHaveAttribute("autocomplete", "off");
      await expect.element(field).toHaveAttribute("enterkeyhint", "done");
    }
    await expect.element(capacity()).toHaveAttribute("inputmode", "numeric");
    await expect.element(capacity()).toHaveAttribute("enterkeyhint", "done");
    await expect.element(price("Élève")).toHaveAttribute("inputmode", "decimal");
    await expect.element(price("Élève")).toHaveAttribute("autocomplete", "off");
  });

  it("fills the seats and prices of the restaurant chosen, until the staff change them", async () => {
    await renderForm({ initialRestaurant: null });
    await expect.element(capacity()).toHaveValue("");
    await expect.element(price("Élève")).toHaveValue("");
    await userEvent.click(page.getByRole("radio", { name: "Aristide" }));
    await expect.element(capacity()).toHaveValue("18");
    await expect.element(price("Élève")).toHaveValue("4,00");
    await expect.element(price("Extérieur")).toHaveValue("8,00");

    await userEvent.fill(capacity(), "30");
    await userEvent.fill(price("Élève"), "3,50");
    await userEvent.click(page.getByRole("radio", { name: "Restaurant Pédagogique" }));
    await expect.element(capacity()).toHaveValue("30");
    await expect.element(price("Élève")).toHaveValue("3,50");
    await expect.element(price("Personnel")).toHaveValue("6,10");
  });

  it("takes the menu, theme and note of a past day of the restaurant", async () => {
    await renderForm();
    await userEvent.click(page.getByText("Reprendre un jour précédent"));
    const pick = page.getByRole("button", { name: /^Reprendre le menu du/u });
    // Aristide's day is not offered for the Restaurant Pédagogique.
    await expect.element(pick).toHaveLength(2);
    await userEvent.click(
      page.getByRole("button", {
        name: "Reprendre le menu du jeudi 1er octobre 2026 : Galettes, far breton",
      }),
    );
    await expect.element(menu()).toHaveValue("Galettes, far breton");
    await expect.element(theme()).toHaveValue("Bretagne");
    await expect.element(note()).toHaveValue("Service à 12 h 15");
    await expect.element(pick.first()).not.toBeInTheDocument();
    await expect.element(date()).toHaveTextContent("Choisir le jour");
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

  it("marks the days the chosen restaurant already opened in the calendar of the date only", async () => {
    await renderForm();
    await userEvent.click(date());
    await expect
      .element(
        page.getByRole("dialog").getByRole("button", { name: "mardi 6 octobre 2026, déjà ouvert" }),
      )
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await choose(date(), "jeudi 8 octobre 2026");
    await userEvent.click(cutoffDay());
    await expect
      .element(
        page.getByRole("dialog").getByRole("button", { name: "mardi 6 octobre 2026", exact: true }),
      )
      .toBeVisible();
    await expect.element(page.getByRole("dialog").getByText("déjà ouvert")).not.toBeInTheDocument();
  });

  it("says so when the bookings would already be closed, and still opens the day", async () => {
    const { sent } = await renderForm({ initialDate: TODAY });
    const warning = page.getByText(
      "Ce moment est déjà passé : seule l'équipe pourra ajouter des réservations à ce jour.",
    );
    await expect.element(warning).not.toBeInTheDocument();
    // TEST_NOW is 9:30.
    await userEvent.fill(cutoffTime(), "09:00");
    await expect.element(warning).toBeVisible();
    await fillMenu();
    await userEvent.click(submit());
    await expect.poll(() => sent).toHaveLength(1);
    expect(sent[0]?.closesAt).toBe(Date.parse("2026-10-05T07:00:00.000Z"));
  });

  it("refuses an empty form field by field, and sends nothing", async () => {
    const { sent } = await renderForm({ initialRestaurant: null });
    await userEvent.clear(cutoffTime());
    await userEvent.click(submit());
    await expect.element(page.getByText("Choisissez le restaurant.")).toBeVisible();
    await expect
      .element(date())
      .toHaveAccessibleDescription("Choisissez le jour du service. Choisir le jour");
    await expect.element(menu()).toHaveAccessibleDescription("Indiquez le menu du jour.");
    await expect
      .element(capacity())
      .toHaveAccessibleDescription("Indiquez un nombre de couverts supérieur à 0.");
    await expect
      .element(price("Élève"))
      .toHaveAccessibleDescription("Indiquez un prix en euros (ex. 4,95).");
    expect(sent).toStrictEqual([]);

    await choose(date(), "mercredi 7 octobre 2026");
    await expect.element(date()).not.toHaveAttribute("aria-invalid");
  });

  it("refuses a day the restaurant already opened, and a cutoff after the day", async () => {
    const { sent } = await renderForm({ initialDate: "2026-10-06" });
    await fillMenu();
    await choose(cutoffDay(), "mercredi 7 octobre 2026");
    await userEvent.click(submit());
    await expect
      .element(date())
      .toHaveAccessibleDescription(
        "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour. mardi 6 octobre 2026",
      );
    await expect
      .element(cutoffDay())
      .toHaveAccessibleDescription(
        "Choisissez le jour du service ou un jour qui le précède. mercredi 7 octobre 2026",
      );
    expect(sent).toStrictEqual([]);
  });

  it("sends the day, texts trimmed, prices in cents and the cutoff as an instant", async () => {
    const { sent } = await renderForm({ initialDate: "2026-10-08" });
    await userEvent.fill(menu(), " Velouté de potimarron\nTarte fine ");
    await userEvent.fill(theme(), "Automne");
    await userEvent.fill(note(), "Service à 12 h 15");
    await userEvent.fill(capacity(), "30");
    await userEvent.fill(price("Extérieur"), "12");
    await choose(cutoffDay(), "mercredi 7 octobre 2026");
    await userEvent.fill(cutoffTime(), "18:30");
    await userEvent.click(submit());
    await expect
      .poll(() => sent)
      .toStrictEqual([
        {
          mode: "menu",
          restaurant: "pedagogique",
          date: "2026-10-08",
          menu: "Velouté de potimarron\nTarte fine",
          theme: "Automne",
          note: "Service à 12 h 15",
          capacity: 30,
          closesAt: Date.parse("2026-10-07T16:30:00.000Z"),
          prices: { student: 495, staff: 610, external: 1200 },
        },
      ]);
  });

  it("offers no takeaway day for the restaurant pédagogique", async () => {
    await renderForm();
    await expect.element(menu()).toBeInTheDocument();
    await expect
      .element(page.getByRole("radio", { name: "Plats à emporter" }))
      .not.toBeInTheDocument();
  });

  it("opens a takeaway day of Aristide with its texts and cutoff only", async () => {
    const { sent } = await renderForm({ initialRestaurant: "aristide", initialDate: "2026-10-08" });
    await userEvent.click(page.getByRole("radio", { name: "Plats à emporter" }));
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(capacity()).not.toBeInTheDocument();
    await expect.element(price("Élève")).not.toBeInTheDocument();
    await userEvent.fill(theme(), " Bento ");
    await userEvent.click(submit());
    await expect
      .poll(() => sent)
      .toStrictEqual([
        {
          mode: "items",
          restaurant: "aristide",
          date: "2026-10-08",
          theme: "Bento",
          note: "",
          closesAt: Date.parse("2026-10-08T08:00:00.000Z"),
        },
      ]);
  });

  it("goes back to a menu when the restaurant chosen next only serves one", async () => {
    await renderForm({ initialRestaurant: "aristide" });
    await userEvent.click(page.getByRole("radio", { name: "Plats à emporter" }));
    await userEvent.click(page.getByRole("radio", { name: "Restaurant Pédagogique" }));
    await expect.element(menu()).toBeInTheDocument();
  });

  it("shows a refusal of the server about a field under that field, until the field changes", async () => {
    const onSubmit = vi.fn<(day: OpenDayInput) => Promise<OpenDayRefusal | null>>();
    onSubmit.mockResolvedValue("alreadyOpen");
    await renderForm({ initialDate: "2026-10-08", onSubmit });
    await fillMenu();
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

  it("shows a refusal about no field above the button", async () => {
    await renderForm({
      initialDate: "2026-10-08",
      onSubmit: () => Promise.resolve("forbidden"),
    });
    await fillMenu();
    await userEvent.click(submit());
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Votre compte n'a plus le droit d'ouvrir un jour.");
  });
});
