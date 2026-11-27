import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { CancelBooking } from "@/features/booking/CancelBooking";
import { renderWithProviders } from "@/test/render";

// Only setTimeout is faked: a confirmation that waited on a timer would fall back to rest.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("CancelBooking", () => {
  it.each([
    ["booking", "réservation", /^Vous ne venez plus \?/u, /réserver de nouveau/u],
    ["order", "commande", /^Vous ne passerez pas \?/u, /commander de nouveau/u],
  ] as const)(
    "asks, then confirms a %s in two steps without a timer",
    async (what, word, intro, question) => {
      const onConfirm = vi.fn();
      const { screen } = await renderWithProviders(
        <CancelBooking what={what} busy={false} onConfirm={onConfirm} />,
      );
      await expect.element(screen.getByText(intro)).toBeVisible();
      await screen.getByRole("button", { name: `Annuler ma ${word}` }).click();
      await expect.element(screen.getByText(question)).toHaveFocus();
      await expect
        .element(screen.getByRole("button", { name: `Annuler ma ${word}` }))
        .not.toBeInTheDocument();
      vi.advanceTimersByTime(60_000);
      expect(onConfirm).not.toHaveBeenCalled();
      await screen.getByRole("button", { name: `Oui, annuler ma ${word}` }).click();
      expect(onConfirm).toHaveBeenCalledOnce();
    },
  );

  it("goes back to rest with « Garder ma réservation », the focus on the first button", async () => {
    const onConfirm = vi.fn();
    const { screen } = await renderWithProviders(
      <CancelBooking what="booking" busy={false} onConfirm={onConfirm} />,
    );
    await screen.getByRole("button", { name: "Annuler ma réservation" }).click();
    await screen.getByRole("button", { name: "Garder ma réservation" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Annuler ma réservation" }))
      .toHaveFocus();
    await expect
      .element(screen.getByRole("button", { name: "Garder ma réservation" }))
      .not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it.each([
    [390, 844],
    [1280, 900],
  ])(
    "keeps its red button where it was, as wide, when asked, at %i × %i",
    async (width, height) => {
      await page.viewport(width, height);
      await renderWithProviders(<CancelBooking what="booking" busy={false} onConfirm={vi.fn()} />);
      const ask = page.getByRole("button", { name: "Annuler ma réservation" });
      const { x, width: wide } = ask.element().getBoundingClientRect();
      await userEvent.click(ask);
      const yes = page.getByRole("button", { name: "Oui, annuler ma réservation" });
      await expect.element(yes).toBeVisible();
      const box = yes.element().getBoundingClientRect();
      expect([box.x, box.width]).toEqual([x, wide]);
    },
  );

  it("stays on the confirmation while the cancellation is sent", async () => {
    const { screen } = await renderWithProviders(
      <CancelBooking what="order" busy onConfirm={vi.fn()} />,
    );
    await expect
      .element(screen.getByRole("button", { name: "Envoi en cours…" }))
      .toHaveAttribute("aria-busy", "true");
    await expect.element(screen.getByRole("button", { name: "Garder ma commande" })).toBeDisabled();
  });
});
