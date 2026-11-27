import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";
import { Button } from "@/ui/button/Button";
import { Alert, Banner, Note } from "@/ui/feedback/Alert";

const OFFLINE = "Vous semblez hors ligne. Vérifiez votre connexion internet, puis réessayez.";

describe("Alert", () => {
  it("announces the text of a load failure as an alert, without its button", async () => {
    const { screen } = await renderWithProviders(
      <Alert live="alert" action={<Button variant="primary">Réessayer</Button>}>
        {OFFLINE}
      </Alert>,
    );
    const alert = screen.getByRole("alert");
    await expect.element(alert).toHaveTextContent(OFFLINE);
    expect(alert.element().querySelector("button")).toBeNull();
    await expect.element(screen.getByRole("button", { name: "Réessayer" })).toBeVisible();
    // Icon: decorative.
    expect(screen.container.querySelector("svg")?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it("announces a note politely when asked, and a banner keeps its icon out of its text", async () => {
    const { screen } = await renderWithProviders(
      <>
        <Note tone="warning" live="status">
          Commandes en ligne clôturées à 10h.
        </Note>
        <Banner>Configuration manquante.</Banner>
      </>,
    );
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Commandes en ligne clôturées à 10h.");
    const banner = screen.getByText("Configuration manquante.").element();
    expect(banner.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it.each(["danger", "warning", "success"] as const)(
    "draws a %s box in its own tone, with one icon",
    async (tone) => {
      const { screen } = await renderWithProviders(<Alert tone={tone}>Un e-mail est parti.</Alert>);
      const box = screen.container.querySelector("[data-tone]");
      expect(box?.getAttribute("data-tone")).toBe(tone);
      expect(box?.querySelectorAll("svg")).toHaveLength(1);
    },
  );
});
