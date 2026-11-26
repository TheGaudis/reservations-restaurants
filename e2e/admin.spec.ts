import { randomUUID } from "node:crypto";

import { convexRun, createAccount } from "./backend";
import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend.
test.use({ fixedTime: null });

test("an admin finds an account by its address and makes it staff, then steps down", async ({
  page,
}) => {
  const run = randomUUID();
  const email = `admin.${run}@e2e.example`;
  // Added straight to the backend: a second sign-up would count against the rate limit of Convex Auth.
  const other = `zoe.${run}@e2e.example`;
  convexRun("testing:addAccount", { email: other, name: "Zoé Lambert" });
  // Another admin, so that this one may step down.
  convexRun("testing:addAccount", {
    email: `chef.${run}@e2e.example`,
    name: "Chef",
    role: "admin",
  });

  await createAccount(page, email);
  convexRun("users:setRole", { email, role: "admin" });
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("link", { name: "Équipe" })
    .click();
  await page
    .getByRole("navigation", { name: "Espace équipe" })
    .getByRole("link", { name: "Comptes" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Comptes" })).toBeVisible();

  await page.getByRole("searchbox", { name: "Rechercher un compte" }).fill(`zoe.${run}`);
  await expect(page.getByText("1 compte", { exact: true })).toBeVisible();
  const row = page.getByRole("main").getByRole("listitem");
  await expect(row.getByText("Zoé Lambert")).toBeVisible();
  await expect(row.getByText("Usager", { exact: true })).toBeVisible();

  await row.getByRole("button", { name: "Changer le rôle : Zoé Lambert" }).click();
  await row.getByRole("radio", { name: "Équipe" }).click();
  await expect(
    row.getByText("Zoé Lambert aura le rôle Équipe au lieu du rôle Usager."),
  ).toBeVisible();
  await row.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByText("Zoé Lambert : Équipe.")).toBeVisible();
  await expect(row.getByText("Équipe", { exact: true })).toBeVisible();
  await expect(row.getByRole("radiogroup")).toHaveCount(0);

  // The search stays in the address: a reload shows the same row.
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Rechercher un compte" })).toHaveValue(
    `zoe.${run}`,
  );
  await expect(row.getByText("Équipe", { exact: true })).toBeVisible();

  // Stepping down: the page says what it costs, then closes once the role is gone.
  await page.getByRole("searchbox", { name: "Rechercher un compte" }).fill(`admin.${run}`);
  await row.getByRole("button", { name: /^Changer le rôle : / }).click();
  await row.getByRole("radio", { name: "Équipe" }).click();
  await expect(row.getByText(/Vous n'aurez plus accès à cette page\.$/u)).toBeVisible();
  await row.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Accès réservé" })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Espace équipe" }).getByRole("link", { name: "Comptes" }),
  ).toHaveCount(0);
});
