import { expect, it } from "vitest";

import { api } from "./_generated/api.js";
import { backend } from "./test.setup.ts";

it("answers null to an anonymous caller", async () => {
  const t = backend();
  expect(await t.query(api.users.me)).toBeNull();
});

it("answers the caller's own account, and only that one", async () => {
  const t = backend();
  const [camille] = await t.run(async (ctx) => [
    await ctx.db.insert("users", {
      name: "Camille Martin",
      email: "camille@example.test",
      className: "2 MHR",
      role: "user",
      notifyNewDays: true,
    }),
    await ctx.db.insert("users", {
      name: "Florian Durand",
      email: "florian@example.test",
      role: "admin",
      notifyNewDays: false,
    }),
  ]);
  const asCamille = t.withIdentity({ subject: `${camille}|session` });
  expect(await asCamille.query(api.users.me)).toEqual({
    id: camille,
    name: "Camille Martin",
    email: "camille@example.test",
    className: "2 MHR",
    role: "user",
    notifyNewDays: true,
  });
});
