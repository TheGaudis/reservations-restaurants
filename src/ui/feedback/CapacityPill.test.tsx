import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";
import { CapacityPill } from "@/ui/feedback/CapacityPill";

describe("CapacityPill", () => {
  it.each([
    { state: "available", percent: 60, counts: "12 / 20 couverts", word: "" },
    { state: "almostFull", percent: 25, counts: "5 / 20 couverts", word: "Bientôt complet" },
    { state: "full", percent: 0, counts: "0 / 20 couverts", word: "Complet" },
  ] as const)("shows the $state state with its word", async ({ state, percent, counts, word }) => {
    const { screen } = await renderWithProviders(
      <CapacityPill percent={percent} state={state}>
        {counts}
      </CapacityPill>,
    );
    const pill = screen.getByText(counts).element();
    expect(pill.parentElement?.textContent).toBe(`${counts}${word}`);
    expect(pill instanceof HTMLElement ? pill.dataset["state"] : null).toBe(state);
  });

  it("says « Épuisé » for a sold-out dish", async () => {
    const { screen } = await renderWithProviders(
      <CapacityPill percent={0} state="full" fullLabel="Épuisé">
        0 / 10
      </CapacityPill>,
    );
    await expect.element(screen.getByText("Épuisé")).toBeVisible();
    await expect.element(screen.getByText("Complet")).not.toBeInTheDocument();
  });
});
