import { ConvexError } from "convex/values";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { BookingForm, type BookingInput } from "@/features/booking/BookingForm";
import { renderWithProviders } from "@/test/render";

const PRICES = { student: 495, staff: 610, external: 990 };

const accepted = () => vi.fn<(input: BookingInput) => Promise<void>>().mockResolvedValue();
const refused = (data: { code: string; remaining?: number }) =>
  vi.fn<(input: BookingInput) => Promise<void>>().mockRejectedValue(new ConvexError(data));

// The service is live: the seats left go from 8 to 4 while the form is open.
function Filling({ onSubmit }: { onSubmit: (input: BookingInput) => Promise<void> }) {
  const [max, setMax] = useState(8);
  return (
    <>
      <button type="button" onClick={() => setMax(4)}>
        Quelqu&apos;un d&apos;autre réserve
      </button>
      <BookingForm prices={PRICES} max={max} booking={null} onSubmit={onSubmit} />
    </>
  );
}

describe("BookingForm", () => {
  it("counts people at the prices of the service and shows the total as they change", async () => {
    const onSubmit = accepted();
    const { screen } = await renderWithProviders(
      <BookingForm prices={PRICES} max={8} booking={null} onSubmit={onSubmit} />,
    );
    await expect
      .element(screen.getByRole("group", { name: "Nombre de personnes (8 au maximum)" }))
      .toBeVisible();
    await expect.element(screen.getByText("0 couvert · Total : 0,00 €")).toBeVisible();
    await screen.getByRole("textbox", { name: "Élèves · 4,95 €" }).fill("2");
    await screen.getByRole("button", { name: "Augmenter : Personnels" }).click();
    await expect
      .element(screen.getByRole("textbox", { name: "Personnels · 6,10 €" }))
      .toHaveValue("1");
    await expect
      .element(screen.getByRole("textbox", { name: "Extérieurs · 9,90 €" }))
      .toHaveValue("");
    await expect.element(screen.getByText("3 couverts · Total : 16,00 €")).toBeVisible();

    await screen.getByRole("textbox", { name: "Observation (optionnel)" }).fill("  Une allergie  ");
    await screen.getByRole("button", { name: "Confirmer la réservation" }).click();
    await expect
      .poll(() => onSubmit.mock.calls)
      .toStrictEqual([
        [{ guests: { students: 2, staff: 1, externals: 0 }, observation: "Une allergie" }],
      ]);
  });

  it("asks for at least one person before sending anything", async () => {
    const onSubmit = accepted();
    const { screen } = await renderWithProviders(
      <BookingForm prices={PRICES} max={8} booking={null} onSubmit={onSubmit} />,
    );
    await screen.getByRole("button", { name: "Confirmer la réservation" }).click();
    const students = screen.getByRole("textbox", { name: "Élèves · 4,95 €" });
    await expect.element(students).toHaveAccessibleDescription("Indiquez au moins une personne.");
    await expect.element(students).toHaveFocus();
    // One message for the three counters.
    await expect.element(screen.getByText("Indiquez au moins une personne.")).toHaveLength(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("refuses more people than the seats left, and follows the seats as they go", async () => {
    const onSubmit = accepted();
    const { screen } = await renderWithProviders(<Filling onSubmit={onSubmit} />);
    await screen.getByRole("textbox", { name: "Élèves · 4,95 €" }).fill("3");
    await screen.getByRole("textbox", { name: "Personnels · 6,10 €" }).fill("2");
    await screen.getByRole("button", { name: "Quelqu'un d'autre réserve" }).click();
    await expect
      .element(screen.getByRole("group", { name: "Nombre de personnes (4 au maximum)" }))
      .toBeVisible();
    await screen.getByRole("button", { name: "Confirmer la réservation" }).click();
    await expect
      .element(screen.getByText("4 couverts au maximum (places restantes ce jour-là)."))
      .toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("starts from the booking it edits", async () => {
    const onSubmit = accepted();
    const booking = {
      seats: 3,
      guests: { students: 2, staff: 0, externals: 1 },
      observation: "Table ronde",
    };
    const { screen } = await renderWithProviders(
      <BookingForm prices={PRICES} max={11} booking={booking} onSubmit={onSubmit} />,
    );
    await expect.element(screen.getByRole("textbox", { name: "Élèves · 4,95 €" })).toHaveValue("2");
    await expect
      .element(screen.getByRole("textbox", { name: "Personnels · 6,10 €" }))
      .toHaveValue("");
    await expect
      .element(screen.getByRole("textbox", { name: "Extérieurs · 9,90 €" }))
      .toHaveValue("1");
    await expect
      .element(screen.getByRole("textbox", { name: "Observation (optionnel)" }))
      .toHaveValue("Table ronde");
    await expect.element(screen.getByText("3 couverts · Total : 19,80 €")).toBeVisible();

    await screen.getByRole("button", { name: "Diminuer : Élèves" }).click();
    await screen.getByRole("button", { name: "Enregistrer" }).click();
    await expect
      .poll(() => onSubmit.mock.calls)
      .toStrictEqual([
        [{ guests: { students: 1, staff: 0, externals: 1 }, observation: "Table ronde" }],
      ]);
  });

  it("asks to split the seats of a booking made before the prices", async () => {
    const booking = { seats: 4, guests: null, observation: "" };
    const { screen } = await renderWithProviders(
      <BookingForm prices={null} max={10} booking={booking} onSubmit={accepted()} />,
    );
    await expect
      .element(
        screen.getByText(
          "Réservation enregistrée avant les tarifs : indiquez la répartition de ses 4 couverts.",
        ),
      )
      .toBeVisible();
    // Without prices: no price in the labels, no amount in the total.
    await screen.getByRole("textbox", { name: "Élèves", exact: true }).fill("4");
    await expect.element(screen.getByText("4 couverts", { exact: true })).toBeVisible();
  });

  it("shows under the counters how many seats are left when the server finds the service full", async () => {
    const { screen } = await renderWithProviders(
      <BookingForm
        prices={PRICES}
        max={8}
        booking={null}
        onSubmit={refused({ code: "full", remaining: 2 })}
      />,
    );
    const students = screen.getByRole("textbox", { name: "Élèves · 4,95 €" });
    await students.fill("3");
    await screen.getByRole("button", { name: "Confirmer la réservation" }).click();
    await expect
      .element(students)
      .toHaveAccessibleDescription("Il ne reste que 2 couverts ce jour-là.");
  });

  it("shows a refusal about no field above the button", async () => {
    const { screen } = await renderWithProviders(
      <BookingForm
        prices={PRICES}
        max={8}
        booking={null}
        onSubmit={refused({ code: "tooLate" })}
      />,
    );
    await screen.getByRole("textbox", { name: "Élèves · 4,95 €" }).fill("1");
    await screen.getByRole("button", { name: "Confirmer la réservation" }).click();
    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent(
        "Les réservations en ligne sont closes pour ce jour. Adressez-vous à l'équipe du restaurant.",
      );
  });
});
