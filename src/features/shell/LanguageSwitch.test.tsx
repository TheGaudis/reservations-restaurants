import { expect, it, vi } from "vitest";

import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { chooseLocale } from "@/intl/locale";
import { renderWithProviders } from "@/test/render";

// The real choice reloads the page, which would end the test run.
vi.mock(import("@/intl/locale"), async (importOriginal) => ({
  ...(await importOriginal()),
  chooseLocale: vi.fn(),
}));

it("names each language in itself, shows French pressed, and switches to Alsatian", async () => {
  const { screen } = await renderWithProviders(<LanguageSwitch />);
  const group = screen.getByRole("group", { name: "Langue du site" });
  const french = group.getByRole("button", { name: "Français" });
  const alsatian = group.getByRole("button", { name: "Elsässisch" });
  await expect.element(french).toHaveAttribute("aria-pressed", "true");
  await expect.element(french).toHaveAttribute("lang", "fr");
  await expect.element(alsatian).toHaveAttribute("aria-pressed", "false");
  await expect.element(alsatian).toHaveAttribute("lang", "gsw-FR");

  await french.click();
  expect(chooseLocale).not.toHaveBeenCalled();
  await alsatian.click();
  expect(chooseLocale).toHaveBeenCalledExactlyOnceWith("gsw");
});
