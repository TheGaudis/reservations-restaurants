import { ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { accountsQuery, type Account } from "@/features/admin/accounts";
import type { Role } from "@/features/session/me";
import { OWN_ADMIN, SAMPLE_ACCOUNTS } from "@/test/admin-accounts";
import { TEST_NOW } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { sessionCache } from "@/test/session";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

function adminCache(accounts: Account[] = SAMPLE_ACCOUNTS) {
  const cache = sessionCache("admin");
  cache.setQueryData(accountsQuery.queryKey, accounts);
  return cache;
}

/** Records each mutation by function name; `answer` runs before it resolves and may throw a refusal. */
function mockMutations(answer: (name: string, args: unknown) => void = () => undefined) {
  const calls: Array<[string, unknown]> = [];
  vi.spyOn(ConvexReactClient.prototype, "mutation").mockImplementation((...call) => {
    const name = getFunctionName(call[0]);
    calls.push([name, call[1]]);
    try {
      answer(name, call[1]);
    } catch (error) {
      return Promise.reject(error);
    }
    return Promise.resolve(null);
  });
  return calls;
}

describe("/staff/users for someone who is not an admin", () => {
  it.each(["user", "staff"] as const)(
    "tells a %s that it is reserved, without asking the server for the accounts",
    async (role: Role) => {
      const { screen, queryClient } = await renderRoute("/staff/users", sessionCache(role));
      await expect
        .element(screen.getByRole("heading", { level: 1, name: "Accès réservé" }))
        .toBeVisible();
      expect(queryClient.getQueryState(accountsQuery.queryKey)).toBeUndefined();
    },
  );

  it("sends a visitor to sign in, and back", async () => {
    const { router } = await renderRoute("/staff/users", sessionCache(null));
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: "/staff/users" });
  });
});

describe("/staff/users", () => {
  it("lists every account with its address, class, tier and role, the admin's own marked", async () => {
    const { screen } = await renderRoute("/staff/users", adminCache());
    await expect.element(screen.getByRole("heading", { level: 1, name: "Comptes" })).toBeVisible();
    await expect.element(screen.getByText("4 comptes")).toBeVisible();
    const rows = screen.getByRole("main").getByRole("listitem");
    await expect.element(rows).toHaveLength(4);
    await expect.element(rows.nth(0).getByText("Nom non renseigné")).toBeVisible();
    await expect.element(rows.nth(1).getByText("Vous")).toBeVisible();
    await expect.element(rows.nth(2).getByText("elodie.roux@example.test")).toBeVisible();
    await expect.element(rows.nth(2).getByText("1 CAP · Élève")).toBeVisible();
    await expect.element(rows.nth(2).getByText("Usager", { exact: true })).toBeVisible();
    await expect.element(rows.nth(3).getByText("Hôtellerie · Personnel")).toBeVisible();
    await expect.element(rows.nth(3).getByText("Équipe", { exact: true })).toBeVisible();
  });

  it("searches by name or address, accents and case ignored, and keeps the search in the URL", async () => {
    const { screen, router } = await renderRoute("/staff/users", adminCache());
    const search = screen.getByRole("searchbox", { name: "Rechercher un compte" });
    await search.fill("elo");
    await expect.element(screen.getByText("1 compte")).toBeVisible();
    await expect.element(screen.getByText("Élodie Roux")).toBeVisible();
    await expect.poll(() => router.state.location.search).toEqual({ q: "elo" });
    await search.fill("FLORIAN.DURAND@");
    await expect.element(screen.getByText("Florian Durand")).toBeVisible();
    await search.fill("zzz");
    await expect.element(screen.getByText("Aucun compte ne correspond à « zzz ».")).toBeVisible();
  });

  it("starts from the search of the URL", async () => {
    const { screen } = await renderRoute("/staff/users?q=durand", adminCache());
    await expect
      .element(screen.getByRole("searchbox", { name: "Rechercher un compte" }))
      .toHaveValue("durand");
    await expect.element(screen.getByText("1 compte")).toBeVisible();
  });

  it("changes a role after a sentence that names the person and both roles", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute("/staff/users", adminCache());
    await screen.getByRole("button", { name: "Changer le rôle : Élodie Roux" }).click();
    const editor = screen.getByRole("radiogroup", { name: "Nouveau rôle pour Élodie Roux" });
    await expect
      .element(screen.getByText("Choisissez le nouveau rôle pour Élodie Roux."))
      .toBeVisible();
    await editor.getByRole("radio", { name: "Équipe" }).click();
    await expect
      .element(screen.getByText("Élodie Roux aura le rôle Équipe au lieu du rôle Usager."))
      .toBeVisible();
    expect(calls).toHaveLength(0);
    await screen.getByRole("button", { name: "Confirmer" }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual(["admin:setRole", { userId: "elodie-id", role: "staff" }]);
    await expect.element(screen.getByText("Élodie Roux : Équipe.")).toBeVisible();
    await expect.element(editor).not.toBeInTheDocument();
  });

  it("closes the choice without a change", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute("/staff/users", adminCache());
    await screen.getByRole("button", { name: "Changer le rôle : Florian Durand" }).click();
    await screen.getByRole("radio", { name: "Admin" }).click();
    await screen.getByRole("button", { name: "Annuler" }).click();
    await expect
      .element(screen.getByRole("radiogroup", { name: "Nouveau rôle pour Florian Durand" }))
      .not.toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("warns the last admin before stepping down, and says why the server refused", async () => {
    mockMutations(() => {
      throw new ConvexError({ code: "lastAdmin" });
    });
    const { screen } = await renderRoute("/staff/users", adminCache([OWN_ADMIN]));
    await screen.getByRole("button", { name: "Changer le rôle : Camille Martin" }).click();
    await screen.getByRole("radio", { name: "Équipe" }).click();
    await expect
      .element(
        screen.getByText(
          "Camille Martin aura le rôle Équipe au lieu du rôle Admin. Vous n'aurez plus accès à cette page.",
        ),
      )
      .toBeVisible();
    await screen.getByRole("button", { name: "Confirmer" }).click();
    await expect
      .element(
        screen.getByText(
          "C'est le dernier compte admin : donnez d'abord le rôle Admin à quelqu'un d'autre.",
        ),
      )
      .toBeVisible();
  });
});
