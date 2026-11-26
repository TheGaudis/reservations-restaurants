import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import type { MenuService } from "@/features/services/services-query";
import { EditServiceForm } from "@/features/staff/EditServiceForm";
import type { OpenDayRefusal } from "@/features/staff/open-day-errors";
import type { MenuInput } from "@/features/staff/open-day-rules";
import type { MenuStaffService } from "@/features/staff/staff-service-query";
import { TEST_NOW, TODAY } from "@/test/clock";
import { renderWithProviders } from "@/test/render";
import { menuService } from "@/test/services";
import { menuDraft, staffService } from "@/test/staff-services";

/** Tuesday 6 October 2026, 30 seats; the sample bookings hold 6 of them. */
const BOOKED = staffService(menuService());
const EMPTY = staffService(menuService(0), []);

/** Past days of the restaurant, most recent first. */
const PAST: MenuService[] = [
  {
    ...menuService(10, "2026-10-01"),
    theme: "Bretagne",
    note: "Service à 12 h 15",
    detail: { ...menuService().detail, menu: "Galettes, far breton" },
  },
  menuService(10, "2026-09-29"),
];

async function renderForm(
  service: MenuStaffService,
  answer: (change: MenuInput) => Promise<OpenDayRefusal | null> = () => Promise.resolve(null),
) {
  const sent: MenuInput[] = [];
  await renderWithProviders(
    <EditServiceForm
      service={service}
      pastServices={PAST}
      today={TODAY}
      now={TEST_NOW}
      onSubmit={(change) => {
        sent.push(change);
        return answer(change);
      }}
    />,
    { accent: "r1" },
  );
  return { sent };
}

const menu = () => page.getByRole("textbox", { name: "Menu du jour" });
const capacity = () => page.getByRole("textbox", { name: "Nombre de couverts disponibles" });
const price = (name: "Élève" | "Personnel" | "Extérieur") =>
  page.getByRole("textbox", { name, exact: true });
const submit = () => page.getByRole("button", { name: "Enregistrer" });

describe("EditServiceForm", () => {
  it("starts with what the service offers, its prices editable while nobody booked", async () => {
    await renderForm(EMPTY);
    await expect
      .element(menu())
      .toHaveValue("Velouté de potimarron, suprême de volaille, tarte fine");
    await expect
      .element(page.getByRole("textbox", { name: "Thème du jour (optionnel)" }))
      .toHaveValue("Automne");
    await expect.element(capacity()).toHaveValue("30");
    await expect
      .element(page.getByRole("button", { name: "Jour", exact: true }))
      .toHaveTextContent("mardi 6 octobre 2026");
    await expect.element(page.getByLabelText("Heure")).toHaveValue("10:00");
    await expect.element(price("Élève")).toHaveValue("4,95");
    await expect
      .element(page.getByText("Les prix pourront changer tant que personne n'a réservé."))
      .toBeVisible();
  });

  it("shows the prices without fields once someone booked, and says how many seats are booked", async () => {
    await renderForm(BOOKED);
    await expect.element(price("Élève")).not.toBeInTheDocument();
    await expect.element(page.getByText("4,95 €")).toBeVisible();
    await expect
      .element(page.getByText("Des personnes ont réservé à ces prix : ils ne changent plus."))
      .toBeVisible();
    await expect.element(capacity()).toHaveAccessibleDescription("6 couverts déjà réservés.");
  });

  it("refuses fewer seats than booked before sending anything", async () => {
    const { sent } = await renderForm(BOOKED);
    await userEvent.fill(capacity(), "5");
    await userEvent.click(submit());
    await expect
      .element(capacity())
      .toHaveAccessibleDescription(
        "Indiquez au moins 6 couverts : ils sont déjà réservés. 6 couverts déjà réservés.",
      );
    expect(sent).toStrictEqual([]);
  });

  it("sends the change, with the prices it kept", async () => {
    const { sent } = await renderForm(BOOKED);
    await userEvent.fill(menu(), " Gratin dauphinois ");
    await userEvent.fill(capacity(), "6");
    await userEvent.fill(page.getByLabelText("Heure"), "09:00");
    await userEvent.click(submit());
    await expect
      .poll(() => sent)
      .toStrictEqual([
        {
          menu: "Gratin dauphinois",
          theme: "Automne",
          note: "",
          capacity: 6,
          closesAt: Date.parse("2026-10-06T07:00:00.000Z"),
          prices: { student: 495, staff: 610, external: 990 },
        },
      ]);
  });

  it.each<[OpenDayRefusal, string]>([
    [
      "pricesLocked",
      "Des réservations ont été faites entre-temps : les prix ne peuvent plus changer. Remettez les prix affichés.",
    ],
    [
      "unexpected",
      "Les modifications n'ont pas pu être enregistrées. Vérifiez votre connexion, puis réessayez.",
    ],
  ])("shows the refusal %s above the button", async (refusal, message) => {
    await renderForm(EMPTY, () => Promise.resolve(refusal));
    await userEvent.click(submit());
    await expect.element(page.getByRole("alert")).toHaveTextContent(message);
  });

  it("shows seats booked meanwhile under the seats", async () => {
    await renderForm(EMPTY, () => Promise.resolve("capacityBelowBooked"));
    await userEvent.fill(capacity(), "2");
    await userEvent.click(submit());
    await expect
      .element(capacity())
      .toHaveAccessibleDescription(
        "Des couverts ont été réservés entre-temps : indiquez au moins le nombre de couverts réservés.",
      );
  });

  it("saves a draft with an empty menu and no seat", async () => {
    const { sent } = await renderForm(menuDraft());
    await expect
      .element(
        page.getByText(/Ce jour est un brouillon : le menu et les couverts peuvent attendre/u),
      )
      .toBeVisible();
    await expect.element(menu()).toHaveValue("");
    await expect.element(capacity()).toHaveValue("0");
    await userEvent.click(submit());
    await expect.poll(() => sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ menu: "", capacity: 0 });
  });

  it("takes the menu, theme and note of a past day on a draft", async () => {
    await renderForm(menuDraft());
    await userEvent.click(page.getByText("Reprendre un jour précédent"));
    await userEvent.click(
      page.getByRole("button", {
        name: "Reprendre le menu du jeudi 1er octobre 2026 : Galettes, far breton",
      }),
    );
    await expect.element(menu()).toHaveValue("Galettes, far breton");
    await expect
      .element(page.getByRole("textbox", { name: "Thème du jour (optionnel)" }))
      .toHaveValue("Bretagne");
    await expect
      .element(page.getByRole("textbox", { name: "Note (optionnelle)" }))
      .toHaveValue("Service à 12 h 15");
  });

  it("offers no past menu and needs a menu on a published day", async () => {
    const { sent } = await renderForm(EMPTY);
    await expect.element(page.getByText("Reprendre un jour précédent")).not.toBeInTheDocument();
    await userEvent.clear(menu());
    await userEvent.click(submit());
    await expect.element(menu()).toHaveAccessibleDescription("Indiquez le menu du jour.");
    expect(sent).toStrictEqual([]);
  });
});
