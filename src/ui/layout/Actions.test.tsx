import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { Button } from "@/ui/button/Button";
import { Actions } from "@/ui/layout/Actions";

async function renderActions() {
  const { screen } = await renderWithProviders(
    <div style={{ width: "100%" }}>
      <Actions>
        <Button variant="primary">Réserver</Button>
        <Button variant="ghost">Ajouter des invités</Button>
      </Actions>
    </div>,
  );
  const width = (name: string) =>
    screen.getByRole("button", { name }).element().getBoundingClientRect();
  const row = screen.getByRole("button", { name: "Réserver" }).element().parentElement;
  if (row === null) throw new Error("No row around the actions");
  return {
    main: width("Réserver"),
    quiet: width("Ajouter des invités"),
    row: row.getBoundingClientRect(),
  };
}

describe("Actions", () => {
  it("stacks the actions across the width on a phone, the main one first", async () => {
    await page.viewport(390, 844);
    const { main, quiet, row } = await renderActions();
    expect(main.width).toBe(row.width);
    expect(quiet.width).toBe(row.width);
    expect(main.bottom).toBeLessThanOrEqual(quiet.top);
  });

  it("puts them in a row at their own width on a wider screen", async () => {
    await page.viewport(1024, 768);
    const { main, quiet, row } = await renderActions();
    expect(main.width).toBeLessThan(row.width / 2);
    expect(main.top).toBe(quiet.top);
    expect(main.right).toBeLessThan(quiet.left);
  });
});
