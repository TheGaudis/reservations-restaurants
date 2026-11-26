import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import type { StaffBookingRefusal } from "@/features/staff/staff-booking-errors";
import { personOf, type StaffBookingValues } from "@/features/staff/staff-booking-rules";
import { accountSearchQuery, type StaffBooking } from "@/features/staff/staff-service-query";
import { StaffBookingForm } from "@/features/staff/StaffBookingForm";
import { renderWithProviders, testQueryClient } from "@/test/render";
import { menuService } from "@/test/services";
import { SAMPLE_ACCOUNTS, staffBooking, staffService } from "@/test/staff-services";

/** Tuesday 6 October 2026, 30 seats; the sample bookings hold 6 of them. */
const SERVICE = staffService(menuService());

async function renderForm(
  booking: StaffBooking | null,
  answer: () => Promise<StaffBookingRefusal | null> = () => Promise.resolve(null),
) {
  const sent: StaffBookingValues[] = [];
  const queryClient = testQueryClient();
  queryClient.setQueryData(accountSearchQuery("Camille").queryKey, SAMPLE_ACCOUNTS);
  await renderWithProviders(
    <StaffBookingForm
      service={SERVICE}
      booking={booking}
      submitLabel="Ajouter la réservation"
      onSubmit={(values) => {
        sent.push(values);
        return answer();
      }}
    />,
    { accent: "r1", queryClient },
  );
  return { sent };
}

const name = () => page.getByRole("textbox", { name: "Nom et prénom" });
const className = () => page.getByRole("textbox", { name: "Classe ou service (facultatif)" });
const students = () => page.getByRole("textbox", { name: "Élèves · 4,95 €" });
const submit = () => page.getByRole("button", { name: "Ajouter la réservation" });

describe("StaffBookingForm", () => {
  it("adds a booking under a typed name, with the seats left as its limit", async () => {
    const { sent } = await renderForm(null);
    await expect
      .element(page.getByRole("group", { name: "Nombre de personnes (24 au maximum)" }))
      .toBeVisible();
    await userEvent.fill(name(), "Zoé Petit");
    await userEvent.fill(className(), "1 CAP");
    await userEvent.fill(students(), "2");
    await userEvent.click(submit());
    await expect.poll(() => sent.length).toBe(1);
    expect(sent.map(personOf)).toStrictEqual([{ name: "Zoé Petit", className: "1 CAP" }]);
  });

  it("asks for a name before sending anything", async () => {
    const { sent } = await renderForm(null);
    await userEvent.fill(students(), "1");
    await userEvent.click(submit());
    await expect.element(name()).toHaveAccessibleDescription(/^Indiquez le nom de la personne\./u);
    expect(sent).toStrictEqual([]);
  });

  it("offers the accounts matching the typed name, and books for the one picked", async () => {
    const { sent } = await renderForm(null);
    await userEvent.fill(name(), "Camille");
    const results = page.getByRole("region", { name: "Comptes correspondants" });
    await expect.element(results.getByText("camille.martin@lycee.example")).toBeVisible();
    await results
      .getByRole("button", { name: "Réserver pour le compte de Camille Martin" })
      .click();
    await expect.element(name()).not.toBeInTheDocument();
    await expect.element(page.getByText("Pour le compte de")).toBeVisible();
    await userEvent.fill(students(), "1");
    await userEvent.click(submit());
    await expect.poll(() => sent.length).toBe(1);
    expect(sent.map(personOf)).toStrictEqual([{ account: SAMPLE_ACCOUNTS[0]?.id }]);
  });

  it("goes back to the typed name", async () => {
    await renderForm(null);
    await userEvent.fill(name(), "Camille");
    await page.getByRole("button", { name: "Réserver pour le compte de Camille Roux" }).click();
    await page.getByRole("button", { name: "Saisir un nom à la place" }).click();
    await expect.element(name()).toHaveValue("Camille");
  });

  it("shows a refusal of the server under the counters", async () => {
    await renderForm(null, () =>
      Promise.resolve({ message: "Il ne reste que 2 couverts ce jour-là.", field: "guests" }),
    );
    await userEvent.fill(name(), "Zoé Petit");
    await userEvent.fill(students(), "3");
    await userEvent.click(submit());
    await expect.element(page.getByText("Il ne reste que 2 couverts ce jour-là.")).toBeVisible();
  });

  it("changes a typed booking, its own seats counted as free", async () => {
    await renderForm(
      staffBooking("Zoé Petit", {
        typed: true,
        className: "1 CAP",
        guests: { students: 1, staff: 0, externals: 2 },
      }),
    );
    await expect.element(name()).toHaveValue("Zoé Petit");
    await expect.element(className()).toHaveValue("1 CAP");
    await expect.element(students()).toHaveValue("1");
    await expect
      .element(page.getByRole("group", { name: "Nombre de personnes (27 au maximum)" }))
      .toBeVisible();
  });

  it("keeps the name of an account's booking out of reach", async () => {
    await renderForm(staffBooking("Camille Martin"));
    await expect.element(name()).not.toBeInTheDocument();
    await expect.element(page.getByText("Camille Martin")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Saisir un nom à la place" }))
      .not.toBeInTheDocument();
  });
});
