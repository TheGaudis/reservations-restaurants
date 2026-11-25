import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { IconButton } from "@/ui/button/IconButton";
import { ChevronNextIcon } from "@/ui/icons";

describe("IconButton", () => {
  it("is named by its aria-label only, the icon is hidden", async () => {
    const { screen } = await renderWithProviders(
      <IconButton aria-label="Semaine suivante">
        <ChevronNextIcon />
      </IconButton>,
    );
    const button = screen.getByRole("button", { name: "Semaine suivante" });
    await expect.element(button).toHaveAttribute("type", "button");
    expect(button.element().querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("is reached with Tab and activated with Enter and Space", async () => {
    const onClick = vi.fn();
    const { screen } = await renderWithProviders(
      <IconButton aria-label="Afficher le mot de passe" onClick={onClick}>
        <ChevronNextIcon />
      </IconButton>,
    );
    await userEvent.tab();
    const button = screen.getByRole("button", { name: "Afficher le mot de passe" });
    await expect.element(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });
});
