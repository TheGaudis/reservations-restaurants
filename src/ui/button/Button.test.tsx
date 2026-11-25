import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { Button } from "@/ui/button/Button";
import { PrintIcon } from "@/ui/icons";

describe("Button", () => {
  it("is a type=button named by its label, activated by a click, Enter and Space", async () => {
    const onClick = vi.fn();
    const { screen } = await renderWithProviders(<Button onClick={onClick}>Modifier</Button>);
    const button = screen.getByRole("button", { name: "Modifier" });
    await expect.element(button).toHaveAttribute("type", "button");
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    expect(button.element().matches(":focus-visible")).toBe(true);
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it("ignores a disabled button", async () => {
    const onClick = vi.fn();
    const { screen } = await renderWithProviders(
      <Button disabled onClick={onClick}>
        Annuler
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Annuler" });
    await expect.element(button).toBeDisabled();
    await userEvent.click(button, { force: true });
    expect(onClick).not.toHaveBeenCalled();
  });

  it("stays focused while busy, says « Envoi en cours… » and ignores clicks", async () => {
    const onClick = vi.fn();
    const { screen } = await renderWithProviders(
      <Button variant="primary" busy onClick={onClick}>
        Valider
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Envoi en cours…" });
    await expect.element(button).toHaveAttribute("aria-busy", "true");
    await expect.element(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await userEvent.click(button, { force: true });
    await userEvent.keyboard("{Enter}");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("takes the waiting label given by the caller", async () => {
    const { screen } = await renderWithProviders(
      <Button variant="primary" busy busyLabel="Nouvelle tentative…">
        Réessayer
      </Button>,
    );
    await expect
      .element(screen.getByRole("button", { name: "Nouvelle tentative…" }))
      .toHaveAttribute("aria-busy", "true");
  });

  it("keeps an icon out of the name", async () => {
    const { screen } = await renderWithProviders(
      <Button>
        <PrintIcon />
        Imprimer la liste
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Imprimer la liste" });
    expect(button.element().querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});
