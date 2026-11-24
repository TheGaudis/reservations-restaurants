import { expect, it } from "vitest";

import { renderRoute } from "@/test/render";

it("shows the home page on /", async () => {
  const { screen } = await renderRoute("/");
  await expect
    .element(screen.getByRole("heading", { level: 1, name: "Réservations" }))
    .toBeVisible();
});

it("shows the not-found page for an unknown path", async () => {
  const { screen, router } = await renderRoute("/unknown");
  await expect
    .element(screen.getByRole("heading", { level: 1, name: "Page introuvable" }))
    .toBeVisible();
  await screen.getByRole("link", { name: "Revenir à l'accueil" }).click();
  await expect.poll(() => router.state.location.pathname).toBe("/");
  await expect
    .element(screen.getByRole("heading", { level: 1, name: "Réservations" }))
    .toBeVisible();
});
