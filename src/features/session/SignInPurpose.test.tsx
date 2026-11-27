import { describe, expect, it } from "vitest";

import { SignInPurpose } from "@/features/session/SignInPurpose";
import { renderWithProviders } from "@/test/render";
import { itemsService, menuService } from "@/test/services";
import { fillService, sessionCache } from "@/test/session";

// The sign-in and sign-up pages need the auth provider of Convex, which the route tests do not have: the line is
// tested alone, with the queries its loader fills.
function cache() {
  const queryClient = sessionCache(null, [menuService(3), itemsService()]);
  fillService(queryClient, "aristide", "2026-10-09", null);
  fillService(queryClient, "nowhere", "2026-10-06", null);
  return queryClient;
}

describe("SignInPurpose", () => {
  it.each([
    [
      "/pedagogique/2026-10-06",
      "Connectez-vous pour réserver le mardi 6 octobre 2026 (Restaurant Pédagogique).",
    ],
    ["/aristide/2026-10-08", "Connectez-vous pour commander le jeudi 8 octobre 2026 (Aristide)."],
    [
      "/aristide/2026-10-08/book",
      "Connectez-vous pour commander le jeudi 8 octobre 2026 (Aristide).",
    ],
    [
      "/aristide/2026-10-09",
      "Connectez-vous pour réserver ou commander le vendredi 9 octobre 2026 (Aristide).",
    ],
    ["/me", "Connectez-vous pour voir votre compte."],
    ["/staff/pedagogique/2026-10-06", "Connectez-vous pour accéder à l'espace de l'équipe."],
    [
      "/connect?request=req-1",
      "Connectez-vous pour répondre à l'agent IA qui demande l'accès à votre compte.",
    ],
  ])("says why one signs in, back to %s", async (target, text) => {
    const { screen } = await renderWithProviders(
      <SignInPurpose target={target} action="signIn" />,
      { queryClient: cache() },
    );
    await expect.element(screen.getByText(text)).toBeVisible();
  });

  it.each([
    [
      "/pedagogique/2026-10-06",
      "Créez votre compte pour réserver le mardi 6 octobre 2026 (Restaurant Pédagogique).",
    ],
    ["/me", ""],
    ["/staff", ""],
    ["/connect?request=req-1", ""],
  ])("on the sign-up page, back to %s, says %s", async (target, text) => {
    const { screen } = await renderWithProviders(
      <SignInPurpose target={target} action="signUp" />,
      { queryClient: cache() },
    );
    await expect.poll(() => screen.container.textContent).toBe(text);
  });

  it.each([[undefined], ["/"], ["/nowhere/2026-10-06"]])(
    "says nothing back to %s",
    async (target) => {
      const { screen } = await renderWithProviders(
        <SignInPurpose target={target} action="signIn" />,
        { queryClient: cache() },
      );
      expect(screen.container.textContent).toBe("");
    },
  );
});
