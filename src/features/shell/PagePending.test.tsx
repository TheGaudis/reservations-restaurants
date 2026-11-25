import type { CSSProperties } from "react";
import { afterEach, expect, it } from "vitest";
import { cdp } from "vitest/browser";

import { PagePending } from "@/features/shell/PagePending";
import { renderWithProviders } from "@/test/render";

async function emulateReducedMotion(reduce: boolean) {
  await cdp().send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: reduce ? "reduce" : "no-preference" }],
  });
}

afterEach(async () => {
  await emulateReducedMotion(false);
});

// The delay is a token: a short one here stands for the real wait.
it.each([
  ["by default", false],
  ["when the user asks for less motion, which turns the other animations off", true],
])("says that the connection is slow once the wait is long, %s", async (_, reduce) => {
  await emulateReducedMotion(reduce);
  const { screen } = await renderWithProviders(
    <div style={{ "--delay-slow-notice": "400ms" } as CSSProperties}>
      <PagePending />
    </div>,
  );
  const notice = screen.getByText(/^La connexion est lente\./u);
  await expect.element(notice).not.toBeVisible();
  await expect.element(notice).toBeVisible();
  await expect.element(screen.getByRole("status")).toBeVisible();
});
